<script lang="ts" module>
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import type { GlassLook } from './field-types';
  import type { RadiusSpec } from '../vendor';
  export type GlassTabBarProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class' | 'role'> & GlassLook & {
    children: Snippet; value?: string | null; defaultValue?: string | null; onValueChange?: (value: string) => void;
    minimized?: boolean; defaultMinimized?: boolean; onMinimizedChange?: (minimized: boolean) => void;
    minimizeOnScroll?: boolean; scrollTarget?: HTMLElement | null; disabled?: boolean;
    radius?: RadiusSpec; segmentRadius?: RadiusSpec; labelsInGlass?: boolean; bleed?: number;
  };
</script>
<script lang="ts">
  import { untrack } from 'svelte';
  import { createLensMachine, lensRoom, lensShapes, type LensMachine, type LensLayout, type Point } from '../vendor';
  import { resolveColor } from '../vendor/core/color';
  import { tabAt } from '../vendor/motion/selection';
  import { useTabBarFold } from './tabbar-fold.svelte';
  import { provideTabBar } from './tab-context';
  import { installShapes, localRect, useSurface } from './surface-motion.svelte';
  let { children, value, defaultValue = null, onValueChange, minimized, defaultMinimized = false,
    onMinimizedChange, minimizeOnScroll = false, scrollTarget, appearance, material = 'regular',
    specular, tint, adaptive, class: className, disabled = false, radius = 'capsule',
    segmentRadius, labelsInGlass = true, bleed, onkeydown, onpointerdown, onpointermove,
    onpointerup, onpointercancel, onlostpointercapture, ...attrs }: GlassTabBarProps = $props();

  let host = $state<HTMLDivElement>();
  let local = $state(untrack(() => defaultValue));
  let compactLocal = $state(untrack(() => defaultMinimized));
  let first = $state<string | null>(null);
  let active = $state<string | null>(null);
  let count = $state(0);
  let fullRoom = $state(false);
  let metrics = $state({ overhang: 100, overhangY: 34, lensHeight: 70 });
  const selected = $derived(value === undefined ? local : value);
  const folded = $derived(Boolean((minimized ?? compactLocal) && active));
  const compactWidth = 'calc(var(--lg-segment-height,54px) + 2 * var(--lg-segmented-padding,4px))';
  const folding = useTabBarFold(() => host, () => folded, () => active, compactWidth, () => work.scene());
  const compactLayout = $derived(folded && !folding.folding());
  let nativeLabels = $state(untrack(() => defaultMinimized));
  $effect(() => {
    const bar = host;
    const shouldFold = folded;
    if (shouldFold) { nativeLabels = true; return; }
    if (!untrack(() => nativeLabels)) return;
    const transition = bar?.getAnimations?.().find((animation) =>
      'transitionProperty' in animation && animation.transitionProperty === 'width');
    if (!transition) { nativeLabels = false; return; }
    let current = true;
    const finish = () => { if (current) nativeLabels = false; };
    void transition.finished.then(finish, finish);
    return () => { current = false; };
  });
  function compact(next: boolean) {
    if (next === (minimized ?? compactLocal)) return;
    if (minimized === undefined) compactLocal = next;
    onMinimizedChange?.(next);
  }
  let suppressUntil = 0;
  function choose(next: string) {
    if (disabled) return;
    if (folded) { compact(false); return; }
    if (next === selected) return;
    if (value === undefined) local = next;
    onValueChange?.(next);
  }
  provideTabBar({
    value: () => (folded ? active : selected), focusValue: () => (folded ? active : selected ?? first), disabled: () => disabled, activate: choose,
    consumeClick: () => {
      const suppress = performance.now() <= suppressUntil;
      suppressUntil = 0;
      return suppress;
    },
  });
  const work = useSurface(() => host, () => ({
    appearance, material, specular, tint, adaptive, radius, floating: material !== 'regular',
    shadowLift: material === 'regular' ? 1 : 0,
    labelsInGlass: labelsInGlass && !folded && !folding.folding() && !nativeLabels, steady: true, bleed, ...metrics, overhangY: fullRoom ? undefined : metrics.overhangY,
  }));
  const tabs = (bar: HTMLElement) => [...bar.querySelectorAll<HTMLButtonElement>('[data-lg-tab][data-value]')]
    .filter((tab) => tab.closest('[data-lg-tabbar]') === bar);
  let machine: LensMachine | undefined;
  let layout: LensLayout | undefined;
  let values: string[] = [];
  let priorCompact = false;
  let pointer: number | undefined;
  function measure() {
    if (!host) return;
    const all = tabs(host);
    count = all.length;
    first = all.find((tab) => !tab.disabled)?.dataset.value ?? null;
    active = all.find((tab) => tab.dataset.value === selected && !tab.disabled)?.dataset.value ?? first;
    const shown = compactLayout ? all.filter((tab) => tab.dataset.value === active) : all;
    values = shown.map((tab) => tab.dataset.value ?? '');
    layout = {
      bar: { x: 0, y: 0, width: host.offsetWidth, height: host.offsetHeight },
      segments: shown.map((tab) => {
        const rect = localRect(tab, host!);
        return { ...rect, x: rect.x - 4, width: rect.width + 8 };
      }),
      disabled: shown.map((tab) => tab.disabled),
      dpr: host.ownerDocument.defaultView?.devicePixelRatio ?? 1,
    };
    if (!layout.bar.width || !layout.bar.height || !shown.length) return;
    const index = Math.max(0, values.indexOf((folded ? active : selected) ?? ''));
    if (!machine) {
      machine = createLensMachine(layout, index, { profile: 'tabBar', reducedMotion: () => work.scene()?.reducedMotion ?? false });
    } else {
      machine.layout(layout);
      if (priorCompact !== compactLayout) machine.select(index, false);
      else if (!machine.touching && selected !== null && machine.selected !== index) machine.select(index, !folding.fold());
    }
    priorCompact = compactLayout;
    const box = host.getBoundingClientRect();
    const touchOnly = window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches;
    const travel = touchOnly ? Math.max(
      Math.max(window.screen.width, window.innerWidth) * layout.bar.width / box.width,
      Math.max(window.screen.height, window.innerHeight) * layout.bar.height / box.height,
    ) || Infinity : Infinity;
    const room = lensRoom(layout, 'tabBar', travel);
    const overhangY = compactLayout && metrics.overhangY ? metrics.overhangY : Math.min(room.overhang, room.overhangY);
    if (room.lensHeight !== metrics.lensHeight || room.overhang !== metrics.overhang || overhangY !== metrics.overhangY)
      metrics = { ...room, overhangY };
    work.scene()?.requestFrame();
  }

  $effect(() => {
    const bar = host;
    const scene = work.scene();
    const surface = work.handle();
    if (!bar) return;
    untrack(measure);
    const resize = new ResizeObserver(measure);
    const observe = () => {
      resize.disconnect();
      resize.observe(bar);
      for (const tab of tabs(bar)) resize.observe(tab);
    };
    observe();
    const observer = new MutationObserver(() => { observe(); measure(); });
    observer.observe(bar, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'data-value'] });
    const stop = scene && surface ? scene.animate(installShapes(surface, 'tabbar', (now, dt) => {
      if (!machine || !layout) return { shapes: [], moving: false };
      const frame = machine.advance(dt, now);
      if (!fullRoom && metrics.overhangY > 0 && metrics.overhangY < metrics.overhang &&
        [frame.bar, frame.lens].some((rect) =>
          rect.y < -metrics.overhangY || rect.y + rect.height > layout!.bar.height + metrics.overhangY)) {
        surface.update({ overhangY: undefined });
        fullRoom = true;
      }
      const color = resolveColor('var(--_lg-selection, #0091ff)', bar) ?? undefined;
      const shapes = lensShapes(frame, { bar: radius, segment: segmentRadius ?? null, restBar: layout.bar, selectionColor: color, tabBar: true });
      const part = folding.fold()?.(shapes, layout.bar, layout.segments, now, dt);
      return part ? { shapes: part.shapes, moving: part.moving || frame.moving } : { shapes, moving: frame.moving };
    }), { movesLayout: false }) : undefined;
    return () => { resize.disconnect(); observer.disconnect(); stop?.(); surface?.setShapes([], 'tabbar'); };
  });
  $effect(() => {
    void selected; void compactLayout; void disabled;
    untrack(measure);
  });
  $effect(() => {
    if (!minimizeOnScroll) return;
    const target = scrollTarget ?? window;
    const read = () => Math.max(0, scrollTarget?.scrollTop ?? window.scrollY);
    let last = read();
    const update = () => {
      const y = read();
      if (y > 0 && Math.abs(y - last) < 12) return;
      compact(y > last && y > 12);
      last = y;
    };
    target.addEventListener('scroll', update, { passive: true });
    return () => target.removeEventListener('scroll', update);
  });
  function pointFrom(event: PointerEvent) {
    const bounds = host!.getBoundingClientRect();
    return { x: (event.clientX - bounds.left) * host!.offsetWidth / Math.max(1,bounds.width), y: (event.clientY - bounds.top) * host!.offsetHeight / Math.max(1,bounds.height) };
  }
  let padded = false;
  function start(point: Point) {
    if (folded || disabled || !host || machine?.touching) return false;
    suppressUntil = 0;
    measure();
    if (!machine || !layout) return false;
    const index = tabAt(layout.segments, machine.selected, point.x);
    if (index < 0 || layout.disabled?.[index]) return false;
    machine.press(index, point);
    work.scene()?.requestFrame();
    return true;
  }
  function move(point: Point) {
    machine?.move(point);
    work.scene()?.requestFrame();
  }
  function finish(commit: boolean) {
    if (!machine?.touching) return;
    const index = machine.release(commit);
    if (commit && values[index]) {
      suppressUntil = performance.now() + 450;
      choose(values[index]);
    }
    work.scene()?.requestFrame();
  }
  $effect(() => {
    const bar = host;
    const scene = work.scene();
    if (!scene || !bar || disabled || folded) return;
    const pad = scene.createDragPad(bar, { down: start, move, up: finish });
    if (!pad) return;
    padded = true;
    bar.setAttribute('data-lg-padded', '');
    return () => {
      pad.destroy();
      padded = false;
      bar.removeAttribute('data-lg-padded');
      finish(false);
    };
  });
  function down(event: PointerEvent & { currentTarget: HTMLDivElement }) {
    onpointerdown?.(event);
    if (event.defaultPrevented || event.button !== 0 || !event.isPrimary || pointer !== undefined ||
      (padded && event.pointerType === 'touch') || !host || !start(pointFrom(event))) return;
    pointer = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function up(event: PointerEvent, commit: boolean) {
    if (pointer !== event.pointerId) return;
    pointer = undefined;
    finish(commit);
  }
  function key(event: KeyboardEvent & { currentTarget: HTMLDivElement }) {
    onkeydown?.(event);
    if (event.defaultPrevented || !host || folded || disabled) return;
    const enabled = tabs(host).filter((tab) => !tab.disabled);
    const i = enabled.findIndex((tab) => tab === host?.ownerDocument.activeElement);
    const dir = getComputedStyle(host).direction === 'rtl' ? -1 : 1;
    const next = event.key === 'ArrowRight' ? i + dir : event.key === 'ArrowLeft' ? i - dir
      : event.key === 'ArrowDown' ? i + 1 : event.key === 'ArrowUp' ? i - 1
      : event.key === 'Home' ? 0 : event.key === 'End' ? enabled.length - 1 : null;
    if (i < 0 || next === null) return;
    event.preventDefault();
    const tab = enabled[(next + enabled.length) % enabled.length];
    tab?.focus();
    if (tab?.dataset.value) choose(tab.dataset.value);
  }
</script>

<div {...attrs} bind:this={host} class={className} role="tablist" aria-orientation="horizontal" data-lg-tabbar data-lg-segmented
  data-lg-native-labels={!labelsInGlass || folded || folding.folding() || nativeLabels ? '' : undefined}
  data-minimizable={minimizeOnScroll || minimized !== undefined || defaultMinimized ? '' : undefined}
  data-minimized={compactLayout ? '' : undefined} data-expanding={!folded && nativeLabels && !folding.folding() ? '' : undefined} aria-disabled={disabled || undefined}
  style:--lg-tab-count={Math.max(1,count)} style:width={compactLayout ? compactWidth : undefined}
  onkeydown={key} onpointerdown={down}
  onpointermove={(event) => {
    onpointermove?.(event);
    if (pointer !== event.pointerId || !machine) return;
    move(pointFrom(event));
  }}
  onpointerup={(event) => { onpointerup?.(event); up(event, !event.defaultPrevented); }}
  onpointercancel={(event) => { onpointercancel?.(event); up(event, false); }}
  onlostpointercapture={(event) => { onlostpointercapture?.(event); up(event, false); }}>
  {@render children()}
</div>
<style>
  [data-lg-tabbar][data-minimized] :global([data-lg-tab]:not([data-selected])) { display: none; }
  [data-lg-tabbar]:not([data-lg-surface]) { display: inline-flex; padding: 4px 8px; border-radius: 999px; background: rgb(44 44 46 / .82); }
</style>
