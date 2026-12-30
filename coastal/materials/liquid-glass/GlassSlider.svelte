<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import type { Lifted, Made } from '../materials';
  import { liftedShapes, plainStyle } from './plain';
  import { createSliderMachine } from './vendor/motion/slider';
  import { snapValue, valueAt, valueFraction } from './vendor/motion/range';
  import { thumbShapes } from './vendor/motion/thumb';
  import { forecast, lookAhead } from './vendor/scene/ios/forecast';
  import { slider as motion } from './vendor/motion/constants';
  import { capture, clamp, controlDragPad, controlSurface, fitThumbFace, pointIn, rectIn, reducedMotion } from './control-surface.svelte';
  import { placeThumb, sliderFill, thumbRoom, thumbStage, thumbTransform } from './thumb-stage.svelte';
  import { resized } from '../resized';

  type Props = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'onchange' | 'defaultValue' | 'role'> &
    Pick<Made, 'material'|'optics'|'appearance'|'specular'|'adaptive'> & Pick<Lifted, 'plain'|'lens'> & {
      value?: number; defaultValue?: number; onValueChange?: (value: number) => void; onValueCommit?: (value: number) => void;
      min?: number; max?: number; step?: number; weight?: number; ticks?: boolean; disabled?: boolean; name?: string;
      getValueText?: (value: number) => string; tint?: string | null;
    };
  let { value: controlled, defaultValue, onValueChange, onValueCommit, min = 0, max = 100, step = 1,
    weight, ticks = false, disabled = false, name, getValueText, material = 'clear', optics, plain, lens, tint, appearance, specular, adaptive,
    'aria-label': label = 'Value', 'aria-labelledby': labelledBy, 'aria-describedby': describedBy, style, onpointerdown, onpointermove, onpointerup, onpointercancel, onlostpointercapture, ...attributes }: Props = $props();
  function initial() { return controlled ?? defaultValue ?? min; }
  let local = $state(initial());
  const range = $derived({ min, max: Math.max(min, max), step });
  const shown = $derived(snapValue(controlled ?? local, range));
  const fraction = $derived(valueFraction(shown, range));
  const tickCount = $derived(ticks && step > 0 && (range.max - min) / step <= 40 ? Math.round((range.max - min) / step) + 1 : 0);

  let root = $state<HTMLDivElement>();
  let rail = $state<HTMLDivElement>();
  let track: HTMLDivElement;
  let fill: HTMLDivElement;
  let fixedNode = $state<HTMLDivElement>();
  let thumb = $state<HTMLDivElement>();
  let face: HTMLSpanElement;
  /** What comes up instead of glass. */
  let body = $state<HTMLSpanElement>();
  $effect.pre(() => { if (body) plainStyle(body, plain); });
  const lift = (size: { width: number; height: number }, shapes: Parameters<typeof fitThumbFace>[2], progress: number) => {
    if (!body) return;
    body.style.setProperty('--plain-part', progress.toFixed(4));
    if (!stage.fixed) fitThumbFace(body, size, shapes);
  };
  const stage = thumbStage(() => thumb, { width: 37, height: 24 });
  let railWidth = 0;
  let direction = 1;
  let applied = { face: NaN, position: null as number | null, pull: 0, fill: '' };
  const machine = createSliderMachine({ reducedMotion });
  let pointer: number | undefined;
  let latest = initial();
  let excess = 0;
  let grab: { x: number; fraction: number; width: number; lastX: number; time: number; velocity: number; speed: number | null } | undefined;

  const renderer: ReturnType<typeof controlSurface> = controlSurface(() => stage.fixed ? fixedNode : thumb, () => ({
    body: false, plain, material, optics, appearance, specular, adaptive, radius: 'capsule', lensHeight: Math.ceil(stage.size.height * 1.7),
    ...thumbRoom(stage.size, stage.fixed ? 14 : 0), }), (now, dt, handle) => {
      if (!root || !thumb || !rail || !handle) return false;
      const size = stage.size;
      const width = railWidth || (stage.fixed ? Math.max(0, handle.size.width - size.width) : 0);
      const target = valueFraction(latest, range) * width;
      const frame = machine.advance(dt, now, target, excess, size, width);
      const position = width > 0 && (machine.pressed || frame.moving) ? clamp(frame.position / width, 0, 1) : null;
      const opacity = 1 - frame.progress;
      const scene = renderer.scene;
      if (stage.fixed && scene) {
        const progress = position ?? fraction;
        const dir = direction;
        const half = size.width / 2;
        const length = width + size.width;
        const stretch = Math.abs(frame.pull) * motion.stretch;
        const trackTransform = (pull: number) => {
          const overflow = Math.abs(pull);
          const thickness = 1 - overflow / motion.pullLimit * motion.trackSqueeze;
          return pull
            ? `translate3d(${dir * pull * motion.drift}px,0,0) scale(${1 + overflow * motion.stretch / length},${thickness})`
            : '';
        };
        const travelAt = (at: number, pull: number) => dir * (at * width + pull * (motion.drift + motion.stretch / 2));
        const ahead = frame.moving && !machine.pressed && width > 0
          ? lookAhead(`${machine.revision}:${target}:${excess}:${width}`, () =>
            forecast(machine, (time, at) => machine.advance(time, now + at * 1000, target, excess, size, width)))
          : undefined;
        if (ahead || frame.pull !== applied.pull) scene.glide(track, { transform: trackTransform(frame.pull) },
          ahead?.plan(f => ({ transform: trackTransform(f.pull) })));
        const filled = sliderFill(width + stretch, half, progress);
        const targetFill = `scaleX(${filled / (length + stretch)})`;
        if (targetFill !== applied.fill) fill.style.transform = targetFill;
        if (ahead || opacity !== applied.face) scene.glide(face, { opacity: String(opacity) },
          ahead?.plan(f => ({ opacity: String(1 - f.progress) })));
        applied = { position, face: opacity, pull: frame.pull, fill: targetFill };
        const shapes = liftedShapes(thumbShapes(size, frame, false, 'slider'), lens);
        lift(size, shapes, frame.progress);
        renderer.setShapes(placeThumb(scene, thumb, size, shapes, dir === 1 ? 0 : width, travelAt(progress, frame.pull),
          ahead?.plan(f => ({ transform: thumbTransform(size, thumbShapes(size, f, false, 'slider'),
            travelAt(clamp(f.position / width, 0, 1), f.pull)) }))), 'thumb');
      } else {
        if (applied.position !== position) {
          applied.position = position;
          for (const node of [fill, thumb]) {
            if (position === null) node.style.removeProperty('--_lg-position');
            else node.style.setProperty('--_lg-position', String(position));
          }
        }
        if (applied.pull !== frame.pull) {
          applied.pull = frame.pull;
          track.style.setProperty('--_lg-pull', `${frame.pull}px`);
          thumb.style.setProperty('--_lg-pull', `${frame.pull}px`);
          track.style.setProperty('--_lg-thickness', String(1 - Math.abs(frame.pull) / motion.pullLimit * motion.trackSqueeze));
        }
        if (opacity !== applied.face) {
          applied.face = opacity;
          face.style.opacity = String(opacity);
        }
        const shapes = liftedShapes(thumbShapes(handle.size, frame, false, 'slider'), lens);
        lift(handle.size, shapes, frame.progress);
        if (opacity > 0 || !handle.element.hasAttribute('data-lg-entered')) fitThumbFace(face, handle.size, shapes);
        renderer.setShapes(shapes, 'thumb');
      }
      return frame.moving;
    }, () => !stage.fixed);

  function change(value: number) {
    const next = snapValue(value, range);
    if (next === latest) return next;
    latest = next;
    if (controlled === undefined) local = next;
    onValueChange?.(next);
    return next;
  }
  function begin(x: number) {
    if (disabled || !root || !thumb || !rail || grab) return false;
    const rect = rectIn(rail, root);
    if (rect.width <= 0) return false;
    direction = getComputedStyle(root).direction === 'rtl' ? -1 : 1;
    const bounds = rectIn(face ?? thumb, root);
    const onThumb = Math.abs(x - bounds.x - bounds.width / 2) <= Math.max(24, bounds.width / 2);
    const along = direction === -1 ? rect.x + rect.width - x : x - rect.x;
    const trackLength = rect.width + stage.size.width;
    const seek = clamp((along + stage.size.width / 2) / trackLength, 0, 1);
    const start = onThumb ? (applied.position ?? fraction) : seek;
    grab = { x, fraction: start, width: (weight !== undefined && Number.isFinite(weight) && weight <= 0 ? rect.width : trackLength) * direction,
      lastX: x, time: performance.now(), velocity: 0, speed: null };
    thumb.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    if (renderer.scene) machine.press(performance.now(), direction === -1, false, weight, !onThumb);
    if (!onThumb) change(valueAt(seek, 1, range));
    renderer.wake();
    return true;
  }
  function move(x: number) {
    if (!grab || disabled) return;
    const now = performance.now();
    const ms = now - grab.time;
    if (ms > 0) {
      const speed = ms < 1 ? 0 : (x - grab.lastX) * 1000 / ms;
      grab.velocity = grab.speed === null ? speed : .2 * speed + .8 * grab.speed;
      grab.speed = speed;
      grab.time = now;
      grab.lastX = x;
    }
    const intended = grab.fraction + (x - grab.x) / grab.width;
    excess = (intended - clamp(intended, 0, 1)) * Math.abs(grab.width);
    change(valueAt(intended, 1, range));
    renderer.wake();
  }
  function release(commit: boolean) {
    if (!grab) return;
    const now = performance.now();
    if (commit && grab.speed !== null && now - grab.time < 50) {
      const projected = machine.project(grab.velocity, railWidth, Math.abs(grab.width));
      if (projected !== null) change(valueAt(projected, 1, range));
    }
    grab = undefined; excess = 0; pointer = undefined;
    machine.release(now);
    if (commit) onValueCommit?.(latest);
    renderer.wake();
  }
  function key(e: KeyboardEvent) {
    if (disabled || e.defaultPrevented || !root) return;
    const rtl = getComputedStyle(root).direction === 'rtl' ? -1 : 1;
    const unit = step > 0 ? step : (range.max - min) / 100;
    const page = Math.max(unit, (range.max - min) / 10);
    const keys: Record<string, number> = { ArrowRight: shown + rtl * unit, ArrowLeft: shown - rtl * unit,
      ArrowUp: shown + unit, ArrowDown: shown - unit, PageUp: shown + page, PageDown: shown - page, Home: min, End: range.max };
    // Coast: in a menu, up and down go to the next line.
    if (!Object.hasOwn(keys, e.key) || (/^Arrow(Up|Down)$/.test(e.key) && root.closest('[role=menu]'))) return;
    e.preventDefault();
    const next = change(keys[e.key]!);
    onValueCommit?.(next);
    renderer.wake();
  }
  const padded = controlDragPad(() => root, () => !disabled, { down: (p) => begin(p.x), move: (p) => move(p.x), up: release });
  $effect(() => { latest = shown; renderer.wake(); });
  $effect(() => { if (disabled) release(false); });
  $effect(() => {
    const node = rail;
    if (!node) return;
    if (stage.fixed) direction = getComputedStyle(node).direction === 'rtl' ? -1 : 1;
    railWidth = node.offsetWidth;
    return resized(() => {
      if (node.offsetWidth === railWidth) return;
      railWidth = node.offsetWidth;
      renderer.wake();
    }, node);
  });
</script>

<div {...attributes} bind:this={root} data-lg-slider="" data-disabled={disabled ? '' : undefined}
  style={typeof style === 'string' ? style : undefined}
  style:--lg-slider-fill={tint ?? undefined}
  onpointerdown={(e) => {
    onpointerdown?.(e);
    if (e.defaultPrevented || !root || e.button !== 0 || pointer !== undefined || (padded() && e.pointerType === 'touch') || !begin(pointIn(e, root).x)) return;
    pointer = e.pointerId;
    capture(root, e);
    e.preventDefault();
  }}
  onpointermove={(e) => { onpointermove?.(e); if (root && e.pointerId === pointer) move(pointIn(e, root).x); }}
  onpointerup={(e) => { onpointerup?.(e); if (e.pointerId === pointer) release(true); }}
  onpointercancel={(e) => { onpointercancel?.(e); if (e.pointerId === pointer) release(false); }}
  onlostpointercapture={(e) => { onlostpointercapture?.(e); if (e.pointerId === pointer) release(false); }}
>
  <div bind:this={track} data-lg-slider-track="">
    <div bind:this={fill} data-lg-slider-fill=""
      style:--_lg-progress={stage.fixed ? undefined : 'var(--_lg-position,var(--lg-slider-fraction))'}
      style:--lg-slider-fraction={stage.fixed ? undefined : fraction}></div>
  </div>
  {#if tickCount}
    <div data-lg-slider-ticks="" aria-hidden="true">
      {#each Array(tickCount) as _, i (i)}<span></span>{/each}
    </div>
  {/if}
  <div bind:this={rail} data-lg-slider-rail="">
    {#if stage.fixed}<div bind:this={fixedNode} data-lg-thumb-stage="" aria-hidden="true"></div>{/if}
    <div bind:this={thumb} role="slider" data-lg-ignore={stage.fixed ? '' : undefined}
      style:--_lg-progress={stage.fixed ? undefined : 'var(--_lg-position,var(--lg-slider-fraction))'}
      style:--lg-slider-fraction={stage.fixed ? undefined : fraction}
      tabindex={disabled ? -1 : 0} aria-valuemin={min} aria-valuemax={range.max}
      aria-valuenow={shown} aria-valuetext={getValueText?.(shown)} aria-orientation="horizontal" aria-disabled={disabled || undefined}
      aria-label={label} aria-labelledby={labelledBy} aria-describedby={describedBy} data-lg-slider-thumb="" data-lg-lifts={plain ? '' : undefined} onkeydown={key}>
      <span bind:this={face} data-lg-thumb-face="" data-lg-ignore=""></span>{#if plain}<span bind:this={body} data-plain={plain.blur ? 'blur' : 'opacity'} data-plain-lift></span>{/if}
    </div>
  </div>
  {#if name}<input type="hidden" {name} value={shown} {disabled} />{/if}
</div>
