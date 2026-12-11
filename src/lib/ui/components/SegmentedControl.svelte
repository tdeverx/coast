<script lang="ts" generics="T extends SegmentOption = SegmentOption">
  import { tick, untrack, type Snippet } from 'svelte';
  import type { SegmentOption } from '#lib/ui/controls/filters.js';
  import { liquidGlass } from '#lib/ui/materials/glass.js';
  import { slidingPill } from '#lib/ui/materials/sliding-pill.js';
  import {enabledSegment} from '#lib/ui/controls/segments.js';

  let { options, value = $bindable(), onchange, label, paged = false, landmark, item, layeredGlass = false }: {
    options: T[];
    value: string;
    onchange?: (value: string, direction: -1 | 1) => void;
    label?: string;
    paged?: boolean;
    landmark?: 'navigation';
    item?: Snippet<[T]>;
    layeredGlass?: boolean;
  } = $props();

  const looping = $derived(paged && options.length > 1);
  const copies = $derived(looping ? [0, 1, 2, 3, 4] : [0]);
  const middle = $derived(looping ? 2 : 0);
  const canonical = $derived(middle * options.length);
  const optionIndex = $derived(options.findIndex(option => option.value === value));
  $effect(()=>{
    const resolved=enabledSegment(options,value);
    if(resolved!==value)untrack(()=>{
      const previous=options.findIndex(option=>option.value===value),next=options.findIndex(option=>option.value===resolved);
      value=resolved;chosenCopy=undefined;onchange?.(resolved,next<previous?-1:1);
    });
  });
  let chosenCopy = $state<number>();
  const visibleCopy = $derived(looping ? chosenCopy ?? middle : 0);
  const selected = $derived(optionIndex < 0 ? -1 : visibleCopy * options.length + optionIndex);

  let viewport: HTMLDivElement;
  let track: HTMLDivElement;
  let ready = $state(false);
  let fadeLeft = $state(false);
  let fadeRight = $state(false);
  let rebasing = $state(false);
  let centeredWidth = $state<number>();
  let pointerLocked = false;
  let gesture = false;
  let frame = 0;

  function element(index: number) {
    return track?.querySelector<HTMLElement>(`[data-index="${index}"]`);
  }

  function updateEdges() {
    if (looping || !viewport) return;
    fadeLeft = viewport.scrollLeft > 1;
    fadeRight = viewport.scrollWidth - viewport.clientWidth - viewport.scrollLeft > 1;
  }

  function reveal(index: number, behavior: ScrollBehavior) {
    if (!viewport || !track) return;
    const width = viewport.clientWidth;
    if (!width || (!looping && viewport.scrollWidth <= width)) return;
    const target = element(index);
    if (!target) return;
    if (centeredWidth !== undefined) centeredWidth = target.offsetWidth;
    const left = target.offsetLeft + (target.offsetWidth - width) / 2;
    viewport.scrollTo({ left, behavior });
  }

  // Handles external value changes, including route navigation and a replaced option list.
  $effect(() => {
    const index = selected;
    if (!track || !viewport) return;
    untrack(() => reveal(index, ready ? 'auto' : 'instant'));
  });

  function mountTrack(node: HTMLElement) {
    const host = node.parentElement!;
    const pill = slidingPill(node, () => !pointerLocked && centeredWidth === undefined);
    let previousWidth = -1;
    const resize = new ResizeObserver(() => {
      const width = host.clientWidth;
      if (!width) return;
      if (width !== previousWidth) reveal(selected, 'instant');
      else if (!looping) reveal(selected, 'auto');
      previousWidth = width;
      updateEdges();
      pill.refresh();
      ready = true;
    });
    resize.observe(host);
    resize.observe(node);
    return { destroy() {
      resize.disconnect();
      pill.destroy();
      cancelAnimationFrame(frame);
    } };
  }

  async function rebase(index: number) {
    rebasing = true;
    chosenCopy = Math.floor(index / options.length);
    await tick();
    if (!viewport || !track || selected !== index) {
      rebasing = false;
      return;
    }
    reveal(index, 'instant');
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => { rebasing = false; });
    });
  }

  function choose(index: number, fromArrow = false) {
    const option = options[index % options.length];
    if (!option || option.disabled) return;
    gesture = false;
    pointerLocked = (looping || fadeLeft || fadeRight) && viewport.matches(':hover');
    centeredWidth = fromArrow && looping ? element(index)?.offsetWidth : undefined;
    const previous = selected;
    const direction = index < previous ? -1 : 1;
    chosenCopy = Math.floor(index / options.length);
    onchange?.(option.value, direction);
    value = option.value;
    if (index === previous) reveal(index, 'auto');
  }

  function nextEnabled(start: number, direction: -1 | 1) {
    for (let step = 1; step <= options.length; step++) {
      const index = start + step * direction;
      if (index < 0 || index >= copies.length * options.length) break;
      if (!options[index % options.length].disabled) return index;
    }
    return start;
  }

  /** External paging arrows belong to the parent layout. */
  export async function step(direction: -1 | 1) {
    if (!options.length) return;
    let index = selected;
    if (looping && (index < options.length || index >= (copies.length - 1) * options.length)) {
      index = canonical + optionIndex;
      await rebase(index);
    }
    const next = nextEnabled(index, direction);
    if (next !== index) choose(next, true);
  }

  function settle() {
    if (!looping || !ready || rebasing || selected < 0) return;
    const center = viewport.scrollLeft + viewport.clientWidth / 2;
    // Compare centers in track coordinates so drawer transforms cannot skew the measurement.
    const closest = Array.from(track.querySelectorAll<HTMLElement>('[data-index]')).reduce((best, target) => {
      if (target.matches(':disabled')) return best;
      const distance = Math.abs(target.offsetLeft + target.offsetWidth / 2 - center);
      return distance < best.distance ? { index: Number(target.dataset.index), distance } : best;
    }, { index: selected, distance: Infinity });
    // A native snap may finish while a newer click or arrow step is still centering.
    if (!gesture && closest.index !== selected) return;
    if (gesture && closest.index !== selected) choose(closest.index);
    gesture = false;
    const equivalent = canonical + closest.index % options.length;
    if (closest.index !== equivalent) void rebase(equivalent);
  }

  function keyboard(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const current = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>('[data-index]') : null;
    if (!current) return;
    const index = Number(current.dataset.index);
    const direction = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    if (!direction) return;
    event.preventDefault();
    const next = nextEnabled(index, direction);
    if (next === index) return;
    const accessibleIndex = canonical + next % options.length;
    element(accessibleIndex)?.focus({ preventScroll: true });
    if (options[next % options.length].href) reveal(accessibleIndex, 'auto');
    else choose(next, true);
  }
</script>

{#snippet content(option: T)}
  {#if item}{@render item(option)}{:else}{option.label}{/if}
{/snippet}

<div class="picker-container" class:glass={!layeredGlass} class:layered-glass={layeredGlass}
  class:paged class:looping class:arrow-highlight={centeredWidth !== undefined} use:liquidGlass={!layeredGlass}>
  {#if layeredGlass}<span class="glass segment-glass-backdrop" aria-hidden="true" use:liquidGlass></span>{/if}
  <div class="segment-content" class:fade-inline-edges={looping || fadeLeft || fadeRight}
    class:fade-left={looping || fadeLeft} class:fade-right={looping || fadeRight}>
    {#if centeredWidth !== undefined}
      <span class="sliding-pill-indicator centered-highlight" style:width={`${centeredWidth}px`} aria-hidden="true"></span>
    {/if}
    <!-- svelte-ignore a11y_no_static_element_interactions (Native buttons and links own interaction within the scroll viewport.) -->
    <div class="control-viewport" class:ready bind:this={viewport} onscroll={updateEdges} onscrollend={settle}
      onpointerleave={() => { pointerLocked = false; }}
      onpointerovercapture={event => { if (!viewport.contains(event.relatedTarget as Node | null)) centeredWidth = undefined; }}
      onpointerdown={event => {
        centeredWidth = undefined;
        if (event.pointerType !== 'mouse') gesture = true;
      }}
      onwheel={event => { if (event.deltaX || event.shiftKey) gesture = true; }}
      onfocusin={event => {
        const target = event.target;
        if (!looping && target instanceof HTMLElement && target.matches(':focus-visible[data-index]')) {
          reveal(Number(target.dataset.index), 'auto');
        }
      }}
      onkeydown={keyboard}>
      <div class="segmented-control" class:rebasing bind:this={track} role={landmark ?? 'group'} aria-label={label}
        use:mountTrack>
        {#each copies as copy (copy)}
          {#each options as option, index (option.value)}
            {@const position = copy * options.length + index}
            {@const current = !option.disabled && option.value === value}
            {@const duplicate = copy !== middle}
            {#if option.href && !option.disabled}
              <a href={option.href} aria-label={option.label} data-index={position} data-indicator={position === selected ? '' : undefined}
                aria-current={current ? 'page' : undefined} aria-hidden={duplicate || undefined} tabindex={duplicate ? -1 : undefined}>
                {@render content(option)}
              </a>
            {:else}
              <button type="button" data-index={position} data-indicator={position === selected && !option.disabled ? '' : undefined}
                disabled={option.disabled} aria-pressed={current} aria-hidden={duplicate || undefined} tabindex={duplicate ? -1 : undefined}
                onmousedown={event => { if (duplicate) event.preventDefault(); }} onclick={() => choose(position)}>
                {@render content(option)}
              </button>
            {/if}
          {/each}
        {/each}
      </div>
    </div>
  </div>
</div>

<style>
  .picker-container { min-inline-size:0; max-inline-size:100%; inline-size:max-content; border-radius:999px; }
  .layered-glass { position:relative; }
  .segment-glass-backdrop { position:absolute; inset:0; border-radius:inherit; pointer-events:none; }
  .picker-container.paged { inline-size:100%; }
  .segment-content { --edge-fade:min(48px,25%); position:relative; border-radius:inherit; }
  .segment-content:not(.fade-left) { --edge-fade-start:0px; }
  .segment-content:not(.fade-right) { --edge-fade-end:0px; }
  .control-viewport { overflow-x:auto; overscroll-behavior-x:contain; scrollbar-width:none; border-radius:inherit; scroll-behavior:smooth; }
  .looping .control-viewport { container-type:inline-size; scroll-snap-type:x mandatory; }
  .looping .control-viewport:not(.ready) { visibility:hidden; }
  .segmented-control { inline-size:max-content; }
  .looping .segmented-control { padding-inline:50cqi; }
  .paged:not(.looping) .segmented-control { display:flex; justify-content:center; inline-size:auto; }
  .segmented-control > :is(button,a) { flex:none; }
  .segmented-control > :focus-visible { outline-offset:-2px; }
  .looping .segmented-control > :is(button,a) { scroll-snap-align:center; }
  .segmented-control > button:disabled { color:var(--muted); opacity:.55; cursor:default; }
  .rebasing > :global(.sliding-pill-indicator) { transition:none; }
  .arrow-highlight .segmented-control > :global(.sliding-pill-indicator) { visibility:hidden; transition:none; }
  .centered-highlight { inset-block:var(--segment-inset); left:50%; transform:translateX(-50%); }
  @media (prefers-reduced-motion:reduce) { .control-viewport { scroll-behavior:auto; } }
</style>
