<!-- The refactor's segmented control on the kit's copy of the glass, waiting here for the pill task. Only `options` is new. Adapted from upstream (MIT, see coastal/materials/liquid-glass/vendor/LICENSE). -->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import type { Rect, Shape, SurfaceOptions } from '../../../coastal/materials/liquid-glass/vendor';
  import { createLensMachine, lensRoom, lensShapes, type LensLayout, type LensMachine } from '../../../coastal/materials/liquid-glass/vendor/motion/lens';
  import { tabAt } from '../../../coastal/materials/liquid-glass/vendor/motion/selection';
  import { resolveColor } from '../../../coastal/materials/liquid-glass/vendor/core/color';
  import { provideSegments } from './segments';
  import { clickGuard, controlDragPad, controlSurface, capture, pointIn, rectIn, reducedMotion } from '../../../coastal/materials/liquid-glass/control-surface.svelte';

  type Props = Omit<HTMLAttributes<HTMLDivElement>, 'role' | 'children' | 'onchange' | 'defaultValue'> &
    Pick<SurfaceOptions, 'radius'|'material'|'tint'|'appearance'|'adaptive'|'labelsInGlass'|'specular'|'bleed'|'floating'> & {
      options?: SurfaceOptions; value?: string | null; defaultValue?: string | null; onValueChange?: (value: string) => void;
      kind?: 'tabs'|'radio'; disabled?: boolean; name?: string; children: Snippet;
      segmentRadius?: SurfaceOptions['radius']; profile?: 'tabBar'|'segmented';
      fold?: (shapes: Shape[], layout: Rect, slots: readonly Rect[], now: number, dt: number) => { shapes: Shape[]; moving: boolean };
    };
  let {
    options, value: controlled, defaultValue = null, onValueChange, kind = 'tabs', disabled = false, name, children,
    radius = 'capsule', segmentRadius, specular, material, tint, labelsInGlass = true, bleed, floating = false,
    appearance, adaptive, profile, fold, onpointerdown, onpointermove, onpointerleave, onpointerup, onpointercancel, onlostpointercapture, onkeydown, ...attributes
  }: Props = $props();
  function initial() { return controlled ?? defaultValue; }
  let local = $state<string | null>(initial());
  let root = $state<HTMLDivElement>();
  const selected = $derived(controlled === undefined ? local : controlled);
  let roving = $state<string | null>(null);
  const tabBar = $derived('data-lg-tabbar' in attributes);
  const motionProfile = $derived(profile ?? (floating ? 'tabBar' : 'segmented'));
  let machine: LensMachine | undefined;
  let currentProfile: typeof motionProfile | undefined;
  let layout: LensLayout | undefined;
  let items: HTMLButtonElement[] = [];
  let pointer: number | undefined;
  let hovered: number | null = null;
  const guard = clickGuard();
  let room = $state.raw({ lensHeight: 0, overhang: 0, overhangY: 0 });
  let fullRoom = $state(false);
  let slots: readonly Rect[] = [];
  let selectionColor: ReturnType<typeof resolveColor>;

  const renderer: ReturnType<typeof controlSurface> = controlSurface(() => root, (): SurfaceOptions => {
    const floatingControl = floating && (material ?? renderer.scene?.material) === 'regular';
    return { radius, specular, material, tint, labelsInGlass, bleed, lensHeight: room.lensHeight, overhang: room.overhang,
      overhangY: fullRoom ? undefined : room.overhangY, body: true, floating: floating && !floatingControl,
      shadowLift: floatingControl ? 1 : 0, appearance, adaptive, steady: !!fold, ...options };
  }, (now, dt, handle) => {
    if (!root || !machine || !layout || !handle) return false;
    const frame = machine.advance(dt, now);
    if (!fullRoom && room.overhangY > 0 && room.overhangY < room.overhang &&
      [frame.bar, frame.lens].some(r => r.y < -room.overhangY || r.y + r.height > layout!.bar.height + room.overhangY)) {
      handle.update({ overhangY: undefined });
      fullRoom = true;
    }
    const shapes = lensShapes(frame, { bar: radius, segment: segmentRadius ?? null, restBar: layout.bar,
      selectionColor: selectionColor ?? undefined, tabBar });
    const folded = fold?.(shapes, layout.bar, slots, now, dt);
    renderer.setShapes(folded?.shapes ?? shapes, 'lens');
    return frame.moving || !!folded?.moving;
  });

  function readItems() {
    return [...(root?.querySelectorAll<HTMLButtonElement>('[data-lg-segment]') ?? [])]
      .filter(item => item.closest('[data-lg-segmented]') === root);
  }
  function readColor() {
    if (!root) return;
    selectionColor = resolveColor('var(--_lg-selection, #0091ff)', root);
  }
  function measure() {
    if (!root) return;
    const bar = root;
    items = readItems();
    const first = items.find(item => !item.disabled)?.dataset.value ?? null;
    roving = items.some(item => !item.disabled && item.dataset.value === selected) ? selected : first;
    layout = {
      bar: { x: 0, y: 0, width: bar.offsetWidth, height: bar.offsetHeight },
      segments: items.map(item => rectIn(item, bar)),
      disabled: items.map(item => item.disabled),
      dpr: window.devicePixelRatio || 1,
    };
    const index = Math.max(0, items.findIndex(item => item.dataset.value === selected));
    readColor();
    const measured = tabBar ? { ...layout, segments: layout.segments.map(r => ({ ...r, x: r.x - 4, width: r.width + 8 })) } : layout;
    const changedColumns = tabBar && (slots.length === 1) !== (measured.segments.length === 1);
    slots = measured.segments;
    if (!machine || currentProfile !== motionProfile) {
      currentProfile = motionProfile;
      machine = createLensMachine(measured, index, { profile: motionProfile, reducedMotion });
    } else {
      machine.layout(measured);
      if (changedColumns) machine.select(index, false);
      else if (selected !== null && index !== machine.selected) machine.select(index, !fold);
    }
    let travel = Infinity;
    if (floating && window.matchMedia?.('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches) {
      const box = bar.getBoundingClientRect();
      travel = Math.max(
        Math.max(screen.width, innerWidth) * measured.bar.width / box.width,
        Math.max(screen.height, innerHeight) * measured.bar.height / box.height) || Infinity;
    }
    const next = lensRoom(measured, motionProfile, travel);
    next.overhangY = room.overhangY && fold && bar.hasAttribute('data-minimized')
      ? room.overhangY : Math.min(next.overhang, next.overhangY);
    if (next.lensHeight !== room.lensHeight || next.overhang !== room.overhang || next.overhangY !== room.overhangY) room = next;
    renderer.wake();
  }
  function change(value: string) {
    if (disabled || value === selected) return;
    if (controlled === undefined) local = value;
    onValueChange?.(value);
  }
  provideSegments({
    get value() { return selected; }, get roving() { return roving; }, get kind() { return kind; }, get disabled() { return disabled; },
    select: change, consumeClick: guard.consume,
  });
  function segmentUnder(x: number, y: number) {
    return layout?.segments.findIndex(b => x >= b.x && x < b.x+b.width && y >= 0 && y < layout!.bar.height) ?? -1;
  }
  function segmentAt(point: { x: number; y: number }) {
    if (!layout?.segments.length) return null;
    let next = segmentUnder(point.x, point.y);
    if (next < 0) {
      let distance = Infinity;
      layout.segments.forEach((r, i) => {
        const d = Math.abs(r.x + r.width / 2 - point.x);
        if (d < distance) { distance = d; next = i; }
      });
    }
    return layout.disabled?.[next] ? null : next;
  }
  function start(point: { x: number; y: number }) {
    if (disabled || !renderer.scene) return false;
    measure();
    if (!machine) return false;
    const index = tabBar ? tabAt(slots, machine.selected, point.x) : segmentAt(point);
    if (index === null || index < 0 || items[index]?.disabled) return false;
    machine.press(index, point);
    renderer.wake();
    return true;
  }
  function hover(index: number | null) {
    if (hovered === index) return;
    hovered = index;
    machine?.hover(index);
    renderer.wake();
  }
  function drag(point: { x: number; y: number }) { machine?.move(point); renderer.wake(); }
  function release(commit: boolean) {
    if (!machine?.touching) return;
    pointer = undefined;
    const next = machine.release(commit);
    if (commit) {
      const value = items[next]?.dataset.value;
      if (value !== undefined) change(value);
      guard.mark();
    }
    renderer.wake();
  }
  const padded = controlDragPad(() => root, () => !disabled, { down: start, move: drag, up: release });
  function keyboard(e: KeyboardEvent) {
    if (disabled || e.defaultPrevented || !root) return;
    const candidates = readItems().filter(item => !item.disabled);
    const current = candidates.findIndex(item => item === document.activeElement);
    if (current < 0) return;
    const rtl = getComputedStyle(root).direction === 'rtl' ? -1 : 1;
    const keys: Record<string, number> = { ArrowLeft: current - rtl, ArrowRight: current + rtl, ArrowUp: current - 1,
      ArrowDown: current + 1, Home: 0, End: candidates.length - 1 };
    if (!Object.hasOwn(keys, e.key)) return;
    e.preventDefault();
    const target = candidates[(keys[e.key]! + candidates.length) % candidates.length];
    if (target?.dataset.value !== undefined) { target.focus(); change(target.dataset.value); }
  }

  $effect(() => {
    const bar = root;
    if (!bar) return;
    const resize = new ResizeObserver(measure);
    const observeAll = () => {
      resize.disconnect();
      resize.observe(bar);
      for (const item of readItems()) resize.observe(item);
    };
    const mutations = new MutationObserver(() => { observeAll(); measure(); });
    const colors = new MutationObserver(() => { readColor(); renderer.wake(); });
    observeAll();
    mutations.observe(bar, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'data-value'] });
    colors.observe(bar, { attributes: true, attributeFilter: ['style', 'class', 'data-lg-tone'] });
    untrack(measure);
    return () => { resize.disconnect(); mutations.disconnect(); colors.disconnect(); };
  });
  $effect(() => {
    if (root && renderer.scene) { void motionProfile; void tabBar; void fold; untrack(measure); }
  });
  $effect(() => {
    const value = selected;
    const list = readItems();
    const index = items.findIndex(i => i.dataset.value === value);
    roving = list.some(item => !item.disabled && item.dataset.value === value)
      ? value : list.find(item => !item.disabled)?.dataset.value ?? null;
    if (index >= 0 && machine && index !== machine.selected) machine.select(index);
    renderer.wake();
  });
  $effect(() => { if (disabled) release(false); });
</script>

<div {...attributes} bind:this={root} role={kind === 'tabs' ? 'tablist' : 'radiogroup'}
  aria-orientation="horizontal" aria-disabled={disabled || undefined}
  data-lg-segmented="" data-lg-native-labels={!labelsInGlass ? '' : undefined}
  onkeydown={(e) => { onkeydown?.(e); keyboard(e); }}
  onpointerdown={(e) => {
    onpointerdown?.(e);
    if (!root || e.defaultPrevented || e.button !== 0 || pointer !== undefined || (padded() && e.pointerType === 'touch')) return;
    hover(null);
    if (!start(pointIn(e, root))) return;
    pointer = e.pointerId;
    capture(root, e);
  }}
  onpointermove={(e) => {
    onpointermove?.(e);
    if (!root) return;
    const point = pointIn(e, root);
    if (pointer === e.pointerId) drag(point);
    else if (!disabled && pointer === undefined && !floating && e.pointerType === 'mouse') {
      const next = segmentUnder(point.x, point.y);
      hover(next < 0 ? null : next);
    }
  }}
  onpointerleave={(e) => { onpointerleave?.(e); hover(null); }}
  onpointerup={(e) => { onpointerup?.(e); if(e.pointerId === pointer) release(true); }}
  onpointercancel={(e) => { onpointercancel?.(e); if(e.pointerId === pointer) release(false); }}
  onlostpointercapture={(e) => { onlostpointercapture?.(e); if(e.pointerId === pointer) release(false); }}
>
  {@render children()}
</div>
{#if kind === 'radio' && name}<input type="hidden" {name} value={selected ?? ''} {disabled} />{/if}
