<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import type { SurfaceOptions } from '../vendor';
  import { createPressMachine, pressShapes } from '../vendor/motion/press';
  import { press } from '../vendor/motion/constants';
  import { forecast, lookAhead } from '../vendor/scene/ios/forecast';
  import { capture, controlSurface, faceTransform, glideStyle, pointIn, reducedMotion, ringRadius } from './surface.svelte';
  import { pressAhead, pressBodies } from './press-state';

  type Props = Omit<HTMLButtonAttributes, 'children'> &
    Pick<SurfaceOptions, 'radius'|'material'|'tint'|'appearance'|'adaptive'|'bleed'|'labelsInGlass'|'specular'> & {
      children?: Snippet;
      pressScale?: number;
      element?: HTMLButtonElement;
    };

  let {
    children, type = 'button', disabled, pressScale, radius, material, tint, appearance, adaptive, bleed, labelsInGlass, specular, element: button = $bindable(),
    onpointerdown, onpointermove, onpointerup, onpointercancel, onlostpointercapture, onkeydown, onkeyup, onblur, ...attributes
  }: Props = $props();
  let face: HTMLSpanElement;
  let ring: HTMLSpanElement;
  let pointer: number | undefined;
  const machine = $derived(createPressMachine({ scale: pressScale, reducedMotion }));
  const select = $derived('data-lg-select-trigger' in attributes);
  const renderer: ReturnType<typeof controlSurface> = controlSurface(() => button, (): SurfaceOptions => ({ radius, material, tint, appearance, adaptive, bleed,
    labelsInGlass: labelsInGlass && !renderer.group, specular, overhang: 11 + press.pullLimit * 1.8 }),
    (_now, dt, handle) => {
      if (!button || !handle) return false;
      const size = handle.size;
      machine.size(size.width, size.height);
      const frame = machine.advance(dt);
      const rest = !frame.moving && !machine.pressed && frame.light === 0 && frame.scale === 1;
      const shapes = rest ? [] : pressShapes(frame, handle.radii);
      const transform = faceTransform(frame.body, size.width, size.height);
      const scene = renderer.scene;
      const ahead = scene?.controllers && frame.moving
        ? lookAhead(machine.revision, () => forecast(machine, (time) => machine.advance(time))) : undefined;
      if (transform) pressBodies.set(button, frame.body);
      else pressBodies.delete(button);
      if (ahead) pressAhead.set(button, ahead);
      else pressAhead.delete(button);
      const plan = ahead?.plan(f => ({ transform: faceTransform(f.body, size.width, size.height) }));
      const inGlass = labelsInGlass && !renderer.group;
      glideStyle(scene, face, { transform: inGlass ? '' : transform }, inGlass ? undefined : plan);
      if (select || ring.style.borderRadius || ring.style.transform || button === button.ownerDocument.activeElement) {
        const next = transform && shapes[0] ? ringRadius(frame.body, shapes[0].radii) : '';
        if (ring.style.borderRadius !== next) ring.style.borderRadius = next;
        glideStyle(scene, ring, { transform }, plan);
      }
      renderer.setShapes(shapes, 'press');
      if (rest) button.removeAttribute('data-lg-press');
      return frame.moving;
    }, false, true);

  function start(point?: {x: number; y: number}) {
    if (!button || !renderer.scene || disabled || machine.pressed) return;
    machine.size(button.offsetWidth, button.offsetHeight);
    machine.press(point);
    button.setAttribute('data-lg-press', 'held');
    renderer.wake();
  }
  function end() {
    pointer = undefined;
    if (!machine.pressed) return;
    machine.release();
    button?.setAttribute('data-lg-press', 'return');
    renderer.wake();
  }
  $effect(() => { if (disabled) end(); });
  $effect(() => {
    const node = button;
    if (!node) return;
    const follow = (event: TouchEvent) => {
      const touch = event.targetTouches[0];
      if (!touch || event.targetTouches.length !== 1 || pointer === undefined || !renderer.scene?.controllers) return;
      machine.move(pointIn(touch, node));
      renderer.wake();
    };
    node.addEventListener('touchmove', follow, { passive: true });
    return () => {
      pointer = undefined;
      node.removeEventListener('touchmove', follow);
      node.removeAttribute('data-lg-press');
      pressBodies.delete(node);
      pressAhead.delete(node);
    };
  });
</script>

<button {...attributes} bind:this={button} {type} {disabled} data-lg-button=""
  onpointerdown={(e) => {
    onpointerdown?.(e);
    if (e.defaultPrevented || disabled || e.button !== 0 || pointer !== undefined || !button) return;
    pointer = e.pointerId;
    capture(button, e);
    start(pointIn(e, button));
  }}
  onpointermove={(e) => {
    onpointermove?.(e);
    if (pointer !== e.pointerId || !button) return;
    machine.move(pointIn(e, button));
    renderer.wake();
  }}
  onpointerup={(e) => { onpointerup?.(e); if (pointer === e.pointerId) end(); }}
  onpointercancel={(e) => { onpointercancel?.(e); if (pointer === e.pointerId) end(); }}
  onlostpointercapture={(e) => { onlostpointercapture?.(e); if (pointer === e.pointerId) end(); }}
  onkeydown={(e) => { onkeydown?.(e); if (!e.defaultPrevented && !e.repeat && (e.key === ' ' || e.key === 'Enter')) start(); }}
  onkeyup={(e) => { onkeyup?.(e); if (e.key === ' ' || e.key === 'Enter') end(); }}
  onblur={(e) => { onblur?.(e); end(); }}
>
  <span bind:this={face} data-lg-button-face="">{@render children?.()}</span>
  <span bind:this={ring} data-lg-button-ring="" data-lg-select-ring={select ? '' : undefined} data-lg-ignore="" aria-hidden="true"></span>
</button>
