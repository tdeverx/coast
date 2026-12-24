<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import type { SurfaceOptions } from '../vendor';
  import { createSpring, springSet, springTo, stepSpring } from '../vendor/core/spring';
  import { rubberBand } from '../vendor/core/rubber-band';
  import { uniformRadii } from '../vendor/core/geometry';
  import { shape } from '../vendor/motion/shape';
  import { forecastSprings, lookAhead } from '../vendor/scene/ios/forecast';
  import { capture, controlDragPad, controlSurface, glideStyle, reducedMotion } from './surface.svelte';
  import { clamp01, hexToHsv, hsvToHex, wheelImage, wrap, type Hsv } from './wheel';

  type Props = Omit<HTMLAttributes<HTMLDivElement>, 'onchange'|'children'|'defaultValue'> &
    Pick<SurfaceOptions, 'appearance'|'specular'> & {
      value?: string; defaultValue?: string; size?: number; name?: string; disabled?: boolean;
      onValueChange?: (value: string) => void; onValueCommit?: (value: string) => void;
    };
  let { value: controlled, defaultValue = '#007aff', onValueChange, onValueCommit, size = 240, name, disabled = false,
    appearance, specular, 'aria-label': label = 'Color', style, ...attributes }: Props = $props();
  function initial() { return hexToHsv(controlled ?? defaultValue) ?? { h: 211, s: 1, v: 1 }; }
  let hsv = $state(initial());
  let latest = initial();
  let image = $state<string>();
  let wheel = $state<HTMLDivElement>();
  let knob: HTMLSpanElement;
  let point: HTMLSpanElement;
  let pointer: number | undefined;
  let pressed = $state<'pointer'|'touch'|'key'|null>(null);
  const safeSize = $derived(Math.max(0, Number.isFinite(size) ? size : 240));
  const current = $derived(hsvToHex(hsv));
  const radians = $derived(hsv.h * Math.PI / 180);
  const x = $derived(50 + Math.cos(radians) * hsv.s * 50);
  const y = $derived(50 + Math.sin(radians) * hsv.s * 50);
  const up = createSpring();
  const edge = createSpring();
  const rise = { dampingRatio: .62, response: .3 };
  const fall = { dampingRatio: 1, response: .22 };

  $effect(() => {
    let live = true;
    const density = Math.min(2, Math.max(1, devicePixelRatio || 1));
    void wheelImage(Math.round(safeSize * density)).then((url) => { if (live) image = url; }, () => undefined);
    return () => { live = false; };
  });
  $effect(() => {
    const next = controlled === undefined ? undefined : hexToHsv(controlled);
    if (!next || hsvToHex(next) === hsvToHex(latest)) return;
    latest = { h: next.s && next.v ? next.h : latest.h, s: next.v ? next.s : latest.s, v: next.v };
    hsv = latest;
  });
  const renderer: ReturnType<typeof controlSurface> = controlSurface(() => wheel, () => ({ body: false, material: 'clear', appearance, specular, lensHeight: 66,
    overhang: 49 }), (_now, dt, handle) => {
      if (!wheel || !handle) return false;
      const target = pressed === 'touch' ? 1.1 : pressed ? 1 : 0;
      if (reducedMotion()) { springSet(up, target); springSet(edge, 0); }
      else {
        if (up.target !== target) springTo(up, target, target ? rise : fall);
        if (!target && edge.target !== 0) springTo(edge, 0, rise);
      }
      const rising = stepSpring(up, dt);
      const moving = stepSpring(edge, dt) || rising;
      const p = Math.max(0, up.value), shown = Math.min(1, p);
      const scene = renderer.scene;
      const cx = x / 100 * safeSize, cy = y / 100 * safeSize;
      const transform = scene?.controllers ? `translate3d(${cx}px,${cy}px,0)` : undefined;
      const ahead = scene?.controllers && rising
        ? lookAhead(`${target}:${transform}`, () => forecastSprings([up], () => clamp01(up.value))) : undefined;
      const knobStyle = (lifted: number) => ({ transform, opacity: String(1 - Math.min(1, lifted * 3)) });
      const pointStyle = (lifted: number) => ({ transform, opacity: String(clamp01(lifted * 2 - 1)) });
      glideStyle(scene, knob, knobStyle(shown), ahead?.plan(f => knobStyle(f.value)));
      glideStyle(scene, point, pointStyle(shown), ahead?.plan(f => pointStyle(f.value)));
      const diameter = 14 + (60 - 14) * p;
      const dx = Math.cos(radians) * edge.value * shown;
      const dy = Math.sin(radians) * edge.value * shown;
      const width = diameter + Math.abs(dx), height = diameter + Math.abs(dy);
      const rect = { x: cx + (dx - width) / 2, y: cy + (dy - height) / 2, width, height };
      renderer.setShapes(p < .004 ? [] : [shape('thumb', rect, uniformRadii(Math.min(width, height) / 2), {
        lift: shown, magnify: 1, alpha: Math.min(1, p * 4),
      })], 'lens');
      return moving;
    });

  function change(next: Hsv) {
    const before = hsvToHex(latest);
    latest = next;
    hsv = next;
    const nextHex = hsvToHex(next);
    if (nextHex !== before) onValueChange?.(nextHex);
    renderer.wake();
  }
  function pick(p: {x: number; y: number}) {
    if (!wheel || disabled) return;
    const radius = safeSize / 2;
    if (!radius) return;
    const dx = p.x - radius, dy = p.y - radius;
    const distance = Math.hypot(dx, dy);
    springTo(edge, rubberBand(Math.max(0, distance - radius), 12), rise);
    change({ h: wrap(Math.atan2(dy, dx) * 180 / Math.PI), s: clamp01(distance / radius), v: 1 });
  }
  function stop(commit: boolean) {
    if (pressed === null) return;
    pointer = undefined;
    pressed = null;
    if (commit) onValueCommit?.(hsvToHex(latest));
    renderer.wake();
  }
  const padded = controlDragPad(() => wheel, () => !disabled, {
    down: (p) => {
      if (disabled || pointer !== undefined || !wheel) return false;
      wheel.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
      pressed = 'touch';
      pick(p);
      return true;
    },
    move: pick, up: stop,
  });
  function pickPointer(e: PointerEvent) {
    if (!wheel) return;
    const box = wheel.getBoundingClientRect();
    if (box.width) pick({ x: (e.clientX - box.left) * safeSize / box.width, y: (e.clientY - box.top) * safeSize / box.width });
  }
  function releasePointer(e: PointerEvent) {
    if (pointer !== e.pointerId || !wheel) return;
    pointer = undefined;
    if (wheel.hasPointerCapture(e.pointerId)) wheel.releasePointerCapture(e.pointerId);
    stop(true);
  }
  function key(e: KeyboardEvent) {
    if (disabled || e.defaultPrevented) return;
    const amount = e.shiftKey ? 10 : 1;
    const {h,s} = latest;
    const next = e.key === 'ArrowLeft' ? {h: wrap(h-amount), s, v: 1}
      : e.key === 'ArrowRight' ? {h: wrap(h+amount), s, v: 1}
      : e.key === 'ArrowDown' ? {h, s: clamp01(s-amount/100), v: 1}
      : e.key === 'ArrowUp' ? {h, s: clamp01(s+amount/100), v: 1}
      : undefined;
    if (!next) return;
    e.preventDefault();
    if (!pressed) pressed = 'key';
    change(next);
  }
  $effect(() => { if (disabled) stop(false); });
  $effect(() => { if (current || pressed) renderer.wake(); });
  const fixed = $derived(!!renderer.scene?.controllers);
</script>

<div {...attributes} data-lg-color-picker="" data-disabled={disabled ? '' : undefined}
  style={typeof style === 'string' ? style : undefined} style:--lg-color-wheel-size={`${safeSize}px`} style:--lg-color={current}>
  <div data-lg-color-wheel-colors="" aria-hidden="true"
    style:background-image={image ? `url("${image}")` : undefined} style:background-size={image ? '100% 100%' : undefined}></div>
  <div bind:this={wheel} data-lg-color-wheel="" role="slider" tabindex={disabled ? -1 : 0} aria-label={label}
    aria-roledescription="color wheel" aria-valuemin={0} aria-valuemax={360} aria-valuenow={Math.round(hsv.h)}
    aria-valuetext={`${current}, hue ${Math.round(hsv.h)} degrees, saturation ${Math.round(hsv.s * 100)} percent`}
    aria-disabled={disabled || undefined}
    onpointerdown={(e) => {
      if (!wheel || disabled || e.button !== 0 || pointer !== undefined || (padded() && e.pointerType === 'touch')) return;
      pointer = e.pointerId;
      pressed = e.pointerType === 'touch' ? 'touch' : 'pointer';
      e.preventDefault();
      wheel.focus({preventScroll: true, focusVisible: false} as FocusOptions);
      capture(wheel, e);
      pickPointer(e);
    }}
    onpointermove={(e) => { if (!disabled && e.pointerId === pointer) pickPointer(e); }}
    onpointerup={releasePointer}
    onpointercancel={releasePointer}
    onlostpointercapture={releasePointer}
    onkeydown={key} onkeyup={() => { if (pressed === 'key') stop(true); }}
    onblur={() => { if (pressed === 'key') stop(false); }}
  >
    <span bind:this={knob} data-lg-color-knob="" style:left={fixed ? 0 : `${x}%`} style:top={fixed ? 0 : `${y}%`} aria-hidden="true"></span>
    <span bind:this={point} data-lg-color-point="" style:left={fixed ? 0 : `${x}%`} style:top={fixed ? 0 : `${y}%`} style:opacity={0} aria-hidden="true"></span>
  </div>
  {#if name}<input type="hidden" {name} value={current} {disabled} />{/if}
</div>
