<script lang="ts" generics="T extends SegmentOption = SegmentOption">
  import { tick, untrack, type Snippet } from 'svelte';
  import { enabledSegment } from '#lib/ui/controls/segments.js';
  import type { SegmentOption } from '#lib/ui/controls/filters.js';
  import { liquidGlass } from '#lib/ui/materials/glass.js';
  import { slidingPill } from '#lib/ui/materials/sliding-pill.js';
  import Button from '#lib/ui/components/Button.svelte';
  import StrictButton from './StrictButton.svelte';

  let { options, value = $bindable(), onchange, label, landmark, item, arrows = false }: {
    options: T[];
    value: string;
    onchange?: (value: string, direction: -1 | 1) => void;
    label?: string;
    landmark?: 'navigation';
    item?: Snippet<[T]>;
    arrows?: boolean;
  } = $props();

  const id = $props.id();
  const selected = $derived(options.findIndex(option => option.value === value && !option.disabled));
  let overflowing = $state(false), start = $state(false), end = $state(false), rtl = $state(false);
  const looping = $derived(overflowing && options.length > 1);
  const copies = $derived(looping ? [-2, -1, 0, 1, 2] : [0]);
  const middle = $derived(looping ? 2 * options.length : 0);
  let hovered = $state(-1), focused = $state(-1), pressed = $state(-1), chosen = $state(-1);
  let rebasing = $state(false);
  let rebaseFrame = 0;
  const selectedSlot = $derived(selected < 0 ? -1 : logical(chosen) === selected && looping ? chosen : middle + selected);
  let fixtureState = $state<string>();
  const editedPreview = $derived(['hover', 'focus', 'pressed'].includes(fixtureState ?? '') ? middle + 1 : -1);
  const indicator = $derived([editedPreview, pressed, focused, hovered, selectedSlot]
    .find(index => options[logical(index)] && !options[logical(index)].disabled) ?? -1);
  let viewport: HTMLDivElement, track: HTMLDivElement;
  const previous = $derived(adjacent(selected, -1));
  const next = $derived(adjacent(selected, 1));

  function logical(index: number) {
    return index < 0 || index >= copies.length * options.length ? -1 : index % options.length;
  }
  function adjacent(index: number, direction: -1 | 1) {
    if (index < 0) {
      for (let i = direction > 0 ? 0 : options.length - 1; i >= 0 && i < options.length; i += direction)
        if (!options[i].disabled) return i;
      return -1;
    }
    for (let hop = 1; hop < options.length; hop++) {
      let i = index + hop * direction;
      if (looping) i = (i + options.length) % options.length;
      if (!options[i]) break;
      if (!options[i].disabled) return i;
    }
    return -1;
  }
  function element(index: number) {
    return track?.querySelector<HTMLElement>(`[data-index="${index}"]`);
  }
  function edges() {
    const outer = viewport.getBoundingClientRect();
    const inner = track.getBoundingClientRect();
    rtl = getComputedStyle(viewport).direction === 'rtl';
    start = rtl ? inner.right - outer.right > 1 : outer.left - inner.left > 1;
    end = rtl ? outer.left - inner.left > 1 : inner.right - outer.right > 1;
  }
  function reveal(index: number, behavior: ScrollBehavior = 'auto', centre = false) {
    const node = element(index);
    if (!node || !viewport || viewport.scrollWidth <= viewport.clientWidth) return;
    const a = node.getBoundingClientRect();
    const b = viewport.getBoundingClientRect();
    const inset = parseFloat(getComputedStyle(track).paddingInlineStart);
    if (centre || a.left < b.left + inset - 1 || a.right > b.right - inset + 1)
      viewport.scrollBy({ left: (a.left + a.width / 2 - b.left - b.width / 2) / (b.width / viewport.offsetWidth || 1), behavior });
  }

  function originals() {
    return Array.from(track?.querySelectorAll<HTMLElement>('[data-segment-copy="0"]') ?? []);
  }
  function settleLoop() {
    if (!looping || rebasing || pressed >= 0 || track.contains(document.activeElement)) return;
    const first = element(0), nextCycle = element(options.length);
    if (!first || !nextCycle) return;
    const cycle = Math.abs(nextCycle.offsetLeft - first.offsetLeft);
    if (!cycle) return;
    const x = rtl ? -viewport.scrollLeft : viewport.scrollLeft;
    if (x >= cycle * 1.15 && x <= cycle * 2.85) return;
    const centered = 2 * cycle + (x % cycle + cycle) % cycle;
    const slots = Math.round((centered - x) / cycle) * options.length;
    const equivalent = (index: number) => logical(index) < 0 ? -1 : index + slots;
    rebasing = true;
    const visual = selectedSlot;
    chosen = equivalent(visual);
    hovered = equivalent(hovered);
    viewport.scrollTo({ left: rtl ? -centered : centered, behavior: 'instant' });
    cancelAnimationFrame(rebaseFrame);
    rebaseFrame = requestAnimationFrame(() => {
      rebaseFrame = requestAnimationFrame(() => { rebasing = false; });
    });
  }
  function mountTrack(node: HTMLElement) {
    const host = node.closest<HTMLElement>('[data-segment]')!;
    const scrollport = node.parentElement!;
    // Pointer and focus pick one visual target without changing the selected value.
    const pill = slidingPill(node, () => false, false);
    const specimen = node.closest('[data-segment-preview]');
    const syncFixture = () => { fixtureState = specimen?.getAttribute('data-segment-preview') ?? undefined; };
    const fixtureObserver = specimen ? new MutationObserver(syncFixture) : undefined;
    if (specimen) fixtureObserver?.observe(specimen, { attributes:true, attributeFilter:['data-segment-preview'] });
    syncFixture();
    let measuredWidth = 0;
    let wasLooping = false;
    let frame = 0;
    const measure = () => {
      // Measure against the whole component, not the smaller viewport left by the arrows.
      // This prevents the arrows from keeping themselves visible once everything fits again.
      const entries = originals();
      if (!entries.length) { overflowing = false; return; }
      const shape = getComputedStyle(node);
      const trackGap = parseFloat(shape.columnGap) || 0;
      const contentWidth = entries.reduce((width, item) => width + item.offsetWidth, 0)
        + trackGap * (entries.length - 1) + parseFloat(shape.paddingLeft) + parseFloat(shape.paddingRight);
      // Copies must not contribute intrinsic width to shrink-wrapped auth headers.
      host.style.setProperty('--segment-natural-width',contentWidth+'px');
      const fits = contentWidth <= host.clientWidth + 1;
      const arrowFocus = fits && overflowing && host.contains(document.activeElement) && !node.contains(document.activeElement);
      const before = looping;
      overflowing = !fits;
      const width = scrollport.clientWidth;
      if (width !== measuredWidth || before !== looping || looping !== wasLooping) {
        measuredWidth = width;
        wasLooping = looping;
        if (before !== looping) {
          chosen = hovered = focused = -1;
          void tick().then(() => {
            reveal(selectedSlot, 'instant', looping);
            if (arrowFocus && document.activeElement === document.body)
              (element(selectedSlot) ?? originals().find(option => !option.matches(':disabled')))?.focus({ preventScroll: true });
          });
        } else reveal(focused >= 0 ? focused : selectedSlot, 'instant', looping);
      }
      edges();
      pill.refresh();
    };
    const resize = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    resize.observe(host);
    resize.observe(scrollport);
    resize.observe(node);
    return { destroy() {
      resize.disconnect();
      fixtureObserver?.disconnect();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(rebaseFrame);
      pill.destroy();
    } };
  }

  $effect(() => {
    const resolved = enabledSegment(options, value);
    const index = selectedSlot;
    const centre = looping;
    untrack(() => {
      if (resolved !== value) choose(middle + options.findIndex(option => option.value === resolved));
      else if (!rebasing) reveal(index, 'auto', centre);
    });
  });

  function choose(slot: number, direct?: -1 | 1) {
    const index = logical(slot);
    const option = options[index];
    if (!option || option.disabled) return;
    const direction = direct ?? (slot < selectedSlot ? -1 : 1);
    if (looping) chosen = slot;
    if (value === option.value) return;
    value = option.value;
    onchange?.(option.value, direction);
  }
  function step(direction: -1 | 1) {
    const index = direction < 0 ? previous : next;
    if (index < 0) return;
    let slot = index;
    if (looping && selected >= 0) {
      const stride = direction > 0 ? (index - selected + options.length) % options.length
        : (selected - index + options.length) % options.length;
      slot = selectedSlot + stride * direction;
      if (logical(slot) < 0) slot = middle + index;
    } else if (looping) slot = middle + index;
    if (options[index].href) element(slot)?.click();
    else choose(slot,direction);
  }
  function indexAt(target: EventTarget | null) {
    const node = target instanceof Element ? target.closest<HTMLElement>('[data-index]') : null;
    return node?.parentElement && node.parentElement === track && !node.matches(':disabled') ? Number(node.dataset.index) : -1;
  }
  function pointerIndex(event: MouseEvent) {
    // The whole glass is interactive. In the inset, use the item directly
    // under the pointer's x position (or the closest visible item at an edge).
    if (event.target instanceof Element && event.target.closest('[data-index]')) return indexAt(event.target);
    const rail = viewport.getBoundingClientRect();
    let index = -1, nearest = Infinity;
    for (const option of track.querySelectorAll<HTMLElement>('[data-index]')) {
      const rect = option.getBoundingClientRect();
      const left = Math.max(rail.left, rect.left), right = Math.min(rail.right, rect.right);
      if (right <= left) continue;
      const distance = Math.max(left - event.clientX, event.clientX - right, 0);
      if (distance < nearest) {
        nearest = distance;
        index = option.matches(':disabled') ? -1 : Number(option.dataset.index);
      }
    }
    return index;
  }
  function point(event: PointerEvent) {
    if (event.pointerType === 'touch') return;
    hovered = pointerIndex(event);
  }
  function clearPointer() {
    hovered = pressed = -1;
  }
  function clickInset(event: MouseEvent) {
    if (event.detail === 0 || event.defaultPrevented || !(event.target instanceof Element)
        || event.target.closest('[data-index]')) return;
    element(pointerIndex(event))?.click();
  }
  function keydown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const node = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>('[data-index]') : null;
    if (!node) return;
    const index = logical(Number(node.dataset.index));
    const direction = event.key === 'ArrowLeft' ? (rtl ? 1 : -1) : event.key === 'ArrowRight' ? (rtl ? -1 : 1) : 0;
    const target = direction ? adjacent(index, direction)
      : event.key === 'Home' ? adjacent(-1, 1) : event.key === 'End' ? adjacent(-1, -1) : -1;
    if (target < 0) return;
    event.preventDefault();
    element(middle + target)?.focus({ preventScroll: true });
    reveal(middle + target);
    if (!options[target].href) choose(middle + target,direction || undefined);
  }
</script>

<div class="segment" data-segment data-overflow={overflowing} data-loop={looping}>
  {#if arrows && overflowing}
    <StrictButton actionSize="regular" finish="glass" iconShape="pill"
      contentSpec={{icon:rtl ? 'arrow' : 'arrowLeft',label:label ? `Previous · ${label}` : 'Previous segment'}}
      controls={id} disabled={previous < 0} onclick={() => step(-1)} />
  {/if}
  <div class="segment-hit-area" data-segment-hit-area>
    <div class="segment-surface" data-segment-group>
      <span class="glass segment-glass-backdrop" data-segment-surface aria-hidden="true" use:liquidGlass></span>
      <!-- svelte-ignore a11y_no_static_element_interactions (The native buttons and links own keyboard interaction.) -->
      <div class="segment-viewport" bind:this={viewport} class:fade-start={start} class:fade-end={end}
        onscroll={edges} onscrollend={settleLoop} onkeydown={keydown}
        onmousedown={event => { if (event.target instanceof Element && event.target.closest('[data-segment-clone]')) event.preventDefault(); }}
        onpointerover={point} onpointermove={point} onclick={clickInset}
        onpointerleave={clearPointer}
        onpointerdown={event => { if (event.isPrimary && event.button === 0) pressed = pointerIndex(event); }}
        onpointerup={() => { pressed = -1; }} onpointercancel={clearPointer}
        onfocusin={event => {
          const target = event.target;
          focused = target instanceof HTMLElement && target.matches(':focus-visible') ? indexAt(target) : -1;
          if (focused >= 0) reveal(focused);
        }}
        onfocusout={event => {
          if (indexAt(event.relatedTarget) < 0) focused = -1;
        }}>
        <div class="segmented-control" data-segment-track data-rebasing={rebasing || undefined} data-pill-pressed={pressed >= 0 || undefined} {id} role={landmark ?? 'group'} aria-label={label}
          bind:this={track} use:mountTrack>
          {#each copies as copy (copy)}
            {#each options as option, index (option.value)}
              {@const slot = middle + copy * options.length + index}
              {@const current = index === selected}
              {@const duplicate = copy !== 0}
              {#snippet customItem()}{@render item?.(option)}{/snippet}
              <Button actionSize="small" finish="clear" label={option.label} shimmer={slot === selectedSlot}
                segmentOption={{ index:slot, item:index, indicator:slot === indicator, current:current && !duplicate,
                  copy, clone:duplicate, selected:slot === selectedSlot }}
                href={!option.disabled ? option.href : undefined} disabled={option.disabled}
                pressed={!duplicate && (!option.href || option.disabled) ? current : undefined}
                text={item ? undefined : option.label} children={item ? customItem : undefined}
                onclick={option.href ? undefined : () => choose(slot)}/>
            {/each}
          {/each}
        </div>
      </div>
    </div>
  </div>
  {#if arrows && overflowing}
    <StrictButton actionSize="regular" finish="glass" iconShape="pill"
      contentSpec={{icon:rtl ? 'arrowLeft' : 'arrow',label:label ? `Next · ${label}` : 'Next segment'}}
      controls={id} disabled={next < 0} onclick={() => step(1)} />
  {/if}
</div>

<style>
  .segment { display:flex; align-items:center; gap:var(--space-action); min-inline-size:0; max-inline-size:100%; inline-size:var(--segment-natural-width,max-content); }
  .segment-hit-area { flex:1 1 auto; min-inline-size:0; }
  .segment-surface { position:relative; min-inline-size:0; border-radius:var(--radius-pill); }
  .segment-glass-backdrop { position:absolute; inset:0; border-radius:inherit; pointer-events:none; }
  .segment-viewport {
    --fade-start:0px; --fade-end:0px;
    position:relative; border-radius:inherit; overflow-x:auto; scrollbar-width:none;
    overscroll-behavior-x:contain; scroll-behavior:smooth;
  }
  .fade-start { --fade-start:min(18px,15%); }
  .fade-end { --fade-end:min(18px,15%); }
  .segment-viewport:is(.fade-start,.fade-end) {
    mask-image:linear-gradient(to right,transparent,#000 var(--fade-start),#000 calc(100% - var(--fade-end)),transparent);
  }
  .segment-viewport:dir(rtl):is(.fade-start,.fade-end) {
    mask-image:linear-gradient(to left,transparent,#000 var(--fade-start),#000 calc(100% - var(--fade-end)),transparent);
  }
  .segmented-control { inline-size:max-content; box-sizing:border-box; vertical-align:top; }
  @media(prefers-reduced-motion:reduce) { .segment-viewport { scroll-behavior:auto; } }
</style>
