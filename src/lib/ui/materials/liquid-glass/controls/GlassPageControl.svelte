<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { type SurfaceOptions } from '../vendor';
  import { capture, clamp, controlDragPad, controlSurface, rectIn } from './surface.svelte';

  type Props = Omit<HTMLAttributes<HTMLDivElement>, 'role' | 'children' | 'onchange' | 'defaultValue'> &
    Pick<SurfaceOptions, 'material'|'appearance'|'adaptive'|'tint'> & {
      count: number; value?: number; defaultValue?: number; onValueChange?: (value: number) => void;
      maxVisible?: number; hidesForSinglePage?: boolean; disabled?: boolean;
    };
  let { count, value: controlled, defaultValue = 0, onValueChange, maxVisible = 10, hidesForSinglePage = false,
    disabled = false, appearance, material, adaptive, tint, 'aria-label': label = 'Page', 'aria-valuetext': valueText,
    tabindex, onpointerdown, onpointermove, onpointerup, onpointercancel, onlostpointercapture, onkeydown, ...attributes }: Props = $props();
  function initial() { return controlled ?? defaultValue; }
  const integer = (n: number) => Number.isFinite(n) ? Math.trunc(n) : 0;
  let local = $state(initial());
  const total = $derived(Math.max(0, integer(count)));
  const visible = $derived(Math.min(total, Math.max(3, integer(maxVisible))));
  const page = $derived(clamp(integer(controlled ?? local), 0, total - 1));
  const first = $derived(Math.min(total - visible, Math.max(0, page - Math.floor(visible / 2))));
  let host = $state<HTMLDivElement>();
  let dots = $state<HTMLSpanElement>();
  let lastTap: { x: number; time: number; direction: number } | undefined;
  let drag: { id: number|null; touch: boolean; timer?: ReturnType<typeof setTimeout>;
    origin: number; page: number; start: number; first: number; pitch: number; dir: number;
    active: boolean; moved: boolean; samples: { x: number; time: number }[] } | undefined;

  controlSurface(() => host, () => ({ radius: 'capsule', floating: true, material, appearance, adaptive, tint }));
  function change(i: number) {
    const next = clamp(integer(i), 0, total - 1);
    if (next === page) return;
    if (controlled === undefined) local = next;
    onValueChange?.(next);
  }
  function scrub(x: number, down = false) {
    if (!drag?.active || disabled) return;
    if (drag.touch) {
      const time = performance.now();
      drag.samples.push({ x, time });
      while (drag.samples.length > 20 || time - drag.samples[0]!.time > 120) drag.samples.shift();
      if (!drag.moved && Math.abs(x - drag.origin) <= 16) return;
      drag.moved = true;
    }
    const delta = Math.round((x - (drag.touch ? drag.origin : drag.start)) * drag.dir / drag.pitch);
    change(drag.first + (down ? clamp(delta, 0, visible - 1) : delta));
  }
  function begin(x: number, id: number|null, touch: boolean) {
    if (!host || !dots || disabled || drag || !visible) return false;
    const box = id === null ? rectIn(dots, host) : dots.getBoundingClientRect();
    const width = box.width;
    const rtl = getComputedStyle(host).direction === 'rtl';
    const dir = rtl ? -1 : 1;
    const pitch = width / visible || 15.5;
    const center = box.x + (rtl ? width - pitch / 2 : pitch / 2);
    drag = { id, touch, origin: x, page, active: !touch, moved: false, samples: [], dir, pitch,
      start: touch ? center + dir * (page - first) * pitch : center, first: touch ? page : first };
    if (touch) drag.timer = setTimeout(() => {
      if (!drag || drag.id !== id) return;
      drag.active = true;
      lastTap = undefined;
      drag.samples.push({ x, time: performance.now() });
      host?.setAttribute('data-lg-scrubbing', '');
    }, 150);
    else scrub(x, true);
    return true;
  }
  function end(commit: boolean) {
    const d = drag;
    if (!d) return;
    clearTimeout(d.timer);
    host?.removeAttribute('data-lg-scrubbing');
    drag = undefined;
    if (!commit || !d.touch || disabled) return;
    const now = performance.now();
    if (d.active) {
      const a = d.samples[0], b = d.samples.at(-1);
      if (a && b && b.time > a.time && now - b.time < 120) {
        const velocity = (b.x - a.x) * 1000 * d.dir / (b.time - a.time);
        if (Math.abs(velocity) > 800) change(velocity > 0 ? total - 1 : 0);
      }
      return;
    }
    if (total === 2) { change(1 - d.page); return; }
    const repeat = lastTap && now - lastTap.time < 750 && Math.abs(d.origin - lastTap.x) <= 8;
    const direction = repeat ? lastTap!.direction : Math.abs(d.origin - d.start) <= 3.75 ? 0 : Math.sign(d.origin - d.start) * d.dir;
    lastTap = { x: d.origin, time: now, direction };
    if (direction) change(d.page + direction);
  }
  const padded = controlDragPad(() => host, () => !disabled, {
    down: (p) => begin(p.x, null, true), move: (p) => scrub(p.x), up: end,
  });
  $effect(() => { if (disabled) end(false); });
  $effect(() => () => end(false));

  function keyboard(e: KeyboardEvent) {
    if (disabled || e.defaultPrevented || !host) return;
    const dir = getComputedStyle(host).direction === 'rtl' ? -1 : 1;
    const keys: Record<string, number> = { ArrowLeft: page - dir, ArrowRight: page + dir, ArrowUp: page + 1, ArrowDown: page - 1,
      Home: 0, End: total - 1, PageUp: page + visible, PageDown: page - visible };
    if (!Object.hasOwn(keys, e.key)) return;
    e.preventDefault();
    change(keys[e.key]!);
  }
</script>

{#if total > 0 && (!hidesForSinglePage || total > 1)}
  <div {...attributes} bind:this={host} data-lg-pages="" role="slider" aria-label={label} aria-valuemin={1} aria-valuemax={total}
    aria-valuenow={page+1} aria-valuetext={valueText ?? `${page+1} of ${total}`} aria-disabled={disabled || undefined}
    tabindex={disabled ? -1 : (tabindex ?? 0)} onkeydown={(e) => { onkeydown?.(e); keyboard(e); }}
    onpointerdown={(e) => {
      onpointerdown?.(e);
      if (!host || e.defaultPrevented || e.button !== 0 || (padded() && e.pointerType === 'touch')) return;
      if (begin(e.clientX, e.pointerId, e.pointerType === 'touch')) capture(host, e);
    }}
    onpointermove={(e) => { onpointermove?.(e); if (!e.defaultPrevented && drag?.id === e.pointerId) scrub(e.clientX); }}
    onpointerup={(e) => { onpointerup?.(e); if (drag?.id === e.pointerId) end(true); }}
    onpointercancel={(e) => { onpointercancel?.(e); if (drag?.id === e.pointerId) end(false); }}
    onlostpointercapture={(e) => { onlostpointercapture?.(e); if (drag?.id === e.pointerId) end(false); }}
  >
    <span bind:this={dots} data-lg-dots="" aria-hidden="true">
      {#each Array(visible) as _, i (first + i)}
        <span data-lg-dot="" data-selected={page === first + i ? '' : undefined}
          data-edge={(i === 0 && first > 0) || (i === visible - 1 && first + visible < total) ? '' : undefined}></span>
      {/each}
    </span>
  </div>
{/if}
