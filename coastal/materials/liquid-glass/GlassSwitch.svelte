<script lang="ts">
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import type { Lifted, Made } from '../materials';
  import { liftedShapes, plainStyle } from './plain';
  import { createSwitchMachine } from './vendor/motion/switch';
  import { thumbShapes } from './vendor/motion/thumb';
  import { forecast, lookAhead } from './vendor/scene/ios/forecast';
  import { capture, clickGuard, controlDragPad, controlSurface, fitThumbFace, glideStyle, pointIn, reducedMotion } from './control-surface.svelte';
  import { placeThumb, thumbRoom, thumbStage, thumbTransform } from './thumb-stage.svelte';
  import { resized } from '../resized';

  type Props = Omit<HTMLButtonAttributes, 'children' | 'value' | 'name' | 'onchange'> &
    Pick<Made, 'material'|'optics'|'appearance'|'specular'|'adaptive'> & Pick<Lifted, 'plain'|'lens'> & {
      checked?: boolean; defaultChecked?: boolean; onCheckedChange?: (checked: boolean) => void;
      tint?: string | null; name?: string; value?: string;
    };

  let { checked: controlled, defaultChecked = false, onCheckedChange, material = 'clear', optics, plain, lens, tint, appearance, specular, adaptive,
    name, value = 'on', disabled, onclick, onkeydown, onkeyup, onblur, onpointerdown, onpointermove, onpointerup, onpointercancel, onlostpointercapture, style, ...attributes }: Props = $props();
  function initial() { return controlled ?? defaultChecked; }
  let local = $state(initial());
  const checked = $derived(controlled ?? local);
  let root = $state<HTMLButtonElement>();
  let thumb = $state<HTMLSpanElement>();
  let fixedNode = $state<HTMLSpanElement>();
  const stage = thumbStage(() => thumb, { width: 37, height: 24 });
  let face: HTMLSpanElement;
  /** What comes up instead of glass. */
  let body = $state<HTMLSpanElement>();
  $effect.pre(() => { if (body) plainStyle(body, plain); });
  const lift = (size: { width: number; height: number }, shapes: Parameters<typeof fitThumbFace>[2], progress: number) => {
    if (!body) return;
    body.style.setProperty('--plain-part', progress.toFixed(4));
    if (!stage.fixed) fitThumbFace(body, size, shapes);
  };
  let well: HTMLSpanElement;
  const machine = createSwitchMachine(initial(), { reducedMotion });
  let pointer: number | undefined;
  const guard = clickGuard();
  let applied = { offset: NaN, face: NaN, on: initial(), well: NaN };
  let measured = { width: 63, travel: 22, rtl: false, thumbSize: {width: 37, height: 24} };

  function measure() {
    if (!root || !thumb) return;
    const trackCss = getComputedStyle(root);
    const thumbCss = getComputedStyle(thumb);
    const width = Number.parseFloat(trackCss.width) || root.clientWidth;
    const inset = Number.parseFloat(thumbCss.insetInlineStart) || 0;
    const thumbWidth = Number.parseFloat(thumbCss.width) || thumb.offsetWidth;
    measured = { width, travel: Math.max(0, width - thumbWidth - inset * 2),
      rtl: trackCss.direction === 'rtl',
      thumbSize: { width: thumbWidth, height: Number.parseFloat(thumbCss.height) || thumb.offsetHeight } };
    machine.layout(measured);
  }

  const renderer: ReturnType<typeof controlSurface> = controlSurface(() => stage.fixed ? fixedNode : thumb,
    () => ({
      body: false, radius: 'capsule', plain, material, optics, appearance, specular, adaptive,
      lensHeight: Math.ceil(stage.size.height * 1.7), ...thumbRoom(stage.size, stage.fixed ? 12 : 0),
    }), (now, dt, handle) => {
      if (!root || !thumb || !handle) return false;
      const frame = machine.advance(dt, now);
      if (!stage.fixed && frame.offset !== applied.offset) {
        applied.offset = frame.offset;
        thumb.style.translate = `${frame.offset}px 0`;
      }
      if (applied.well !== frame.well) {
        applied.well = frame.well;
        well.style.opacity = String(frame.well);
      }
      const opacity = 1 - frame.progress;
      const ahead = stage.fixed && frame.moving
        ? lookAhead(machine.revision, () => forecast(machine, (time, at) => machine.advance(time, now + at * 1000)))
        : undefined;
      const scene = renderer.scene;
      if (ahead || opacity !== applied.face) {
        applied.face = opacity;
        glideStyle(scene, face, { opacity: String(opacity) }, ahead?.plan(f => ({ opacity: String(1 - f.progress) })));
      }
      if (frame.on !== applied.on) {
        applied.on = frame.on;
        root.toggleAttribute('data-lg-on', frame.on);
      }
      const size = stage.fixed ? stage.size : handle.size;
      const shapes = liftedShapes(thumbShapes(size, frame), lens);
      lift(size, shapes, frame.progress);
      if (stage.fixed && scene) {
        const base = measured.rtl ? handle.size.width - size.width : 0;
        renderer.setShapes(placeThumb(scene, thumb, size, shapes, base, frame.offset,
          ahead?.plan(f => ({ transform: thumbTransform(size, thumbShapes(size, f), f.offset) }))), 'thumb');
      } else {
        if (opacity > 0 || !handle.element.hasAttribute('data-lg-entered')) fitThumbFace(face, size, shapes);
        renderer.setShapes(shapes, 'thumb');
      }
      return frame.moving;
    }, () => !stage.fixed);

  function change(next: boolean) {
    if (next === checked) return;
    if (controlled === undefined) local = next;
    onCheckedChange?.(next);
    machine.setChecked(controlled ?? next);
    renderer.wake();
  }
  function start(x: number) {
    if (disabled || machine.pressed || !renderer.scene) return false;
    measure();
    machine.press(x, performance.now());
    renderer.wake();
    return true;
  }
  function move(x: number) { machine.drag(x); renderer.wake(); }
  function stop(commit: boolean) {
    const next = machine.release(commit, performance.now());
    pointer = undefined;
    if (next !== null) {
      guard.mark();
      change(next);
    }
    renderer.wake();
  }
  const padded = controlDragPad(() => root, () => !disabled, {
    down: (p) => start(p.x), move: (p) => move(p.x), up: stop,
  });
  $effect(() => { machine.setChecked(checked); renderer.wake(); });
  $effect(() => {
    const fixed = stage.fixed;
    const node = thumb;
    if (!node) return;
    if (fixed) node.style.translate = '';
    else if (!renderer.scene) {
      measure();
      node.style.translate = checked ? `${measured.travel * (measured.rtl ? -1 : 1)}px 0` : '';
    }
  });
  $effect(() => { if (disabled && machine.pressed) stop(false); });
  $effect(() => {
    if (!root || !thumb) return;
    measure();
    renderer.wake();
    return resized(() => { measure(); renderer.wake(); }, root, thumb);
  });
</script>

<button {...attributes} bind:this={root} type="button" role="switch" aria-checked={checked} {disabled}
  data-lg-switch="" data-lg-on={checked ? '' : undefined}
  style={typeof style === 'string' ? style : undefined} style:--lg-switch-on={tint ?? undefined}
  onclick={(e) => {
    onclick?.(e);
    if (e.defaultPrevented || disabled) return;
    if (guard.consume()) return;
    change(!checked);
  }}
  onkeydown={(e) => {
    onkeydown?.(e);
    if (!e.defaultPrevented && !e.repeat && (e.key === ' ' || e.key === 'Enter')) start(0);
  }}
  onkeyup={(e) => {
    onkeyup?.(e);
    if ((e.key === ' ' || e.key === 'Enter') && pointer === undefined && machine.pressed) stop(false);
  }}
  onblur={(e) => { onblur?.(e); if (pointer === undefined && machine.pressed) stop(false); }}
  onpointerdown={(e) => {
    onpointerdown?.(e);
    if (e.defaultPrevented || !root || e.button !== 0 || pointer !== undefined || (padded() && e.pointerType === 'touch')) return;
    if (!start(pointIn(e, root).x)) return;
    pointer = e.pointerId;
    capture(root, e);
  }}
  onpointermove={(e) => { onpointermove?.(e); if (root && e.pointerId === pointer) move(pointIn(e, root).x); }}
  onpointerup={(e) => { onpointerup?.(e); if (e.pointerId === pointer) stop(true); }}
  onpointercancel={(e) => { onpointercancel?.(e); if (e.pointerId === pointer) stop(false); }}
  onlostpointercapture={(e) => { onlostpointercapture?.(e); if (e.pointerId === pointer) stop(false); }}
>
  <span data-lg-switch-track="off" aria-hidden="true"></span>
  <span bind:this={well} data-lg-switch-track="on" aria-hidden="true"></span>
  {#if stage.fixed}<span bind:this={fixedNode} data-lg-thumb-stage="" aria-hidden="true"></span>{/if}
  <span bind:this={thumb} data-lg-switch-thumb="" data-lg-lifts={plain ? '' : undefined} data-lg-ignore={stage.fixed ? '' : undefined} aria-hidden="true"><span bind:this={face} data-lg-thumb-face="" data-lg-ignore=""></span>{#if plain}<span bind:this={body} data-plain={plain.blur ? 'blur' : 'opacity'} data-plain-lift></span>{/if}</span>
</button>
{#if name}<input type="hidden" {name} {value} disabled={disabled || !checked} />{/if}
