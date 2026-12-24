<script lang="ts">
  import { untrack } from 'svelte';
  import type { RadiusSpec, Shape } from './vendor';
  import { createHighlightMachine, highlightShapes, sameShapes } from './vendor/motion/index';
  import { resolveColor } from './vendor/core/color';
  import { panelAnimationId } from './vendor/scene/ios/panel';
  import { computedRadii } from './vendor/scene/surface';
  import { useMaterialScene } from './scene-context';
  import { rectWithin, useMaterialSurface } from './surface-context';

  type Props = { target: HTMLElement | null; radius?: RadiusSpec; concentric?: boolean; tint?: string | null };
  let { target, radius, concentric = true, tint = null }: Props = $props();
  const readScene = useMaterialScene();
  const readSurface = useMaterialSurface();
  const id = $props.id();
  const layer = 'highlight-' + id;
  let dirty = true;
  let scannedAt = -Infinity;
  let animations = false;

  function animationRunning(now: number, doc: Document) {
    if (now !== scannedAt) {
      scannedAt = now;
      animations = doc.getAnimations?.().some((animation) =>
        animation.playState === 'running' && animation.id !== panelAnimationId,
      ) ?? false;
    }
    return animations;
  }

  $effect(() => {
    const scene = readScene?.();
    const surface = readSurface?.();
    if (!scene || !surface) return;
    const machine = createHighlightMachine({ reducedMotion: () => scene.reducedMotion });
    let previous: readonly Shape[] = [];
    let moving = false;
    const stop = scene.animate((now, dt) => {
      if (!dirty && !moving && !scene.layoutChanged && !animationRunning(now, surface.element.ownerDocument)) return false;
      dirty = false;
      const active = target?.isConnected ? target : null;
      const targetRadius = active && computedRadii(getComputedStyle(active), active.offsetWidth, active.offsetHeight);
      const corners = radius ?? (targetRadius && targetRadius.some(Boolean) ? targetRadius : 'capsule');
      machine.target(active ? rectWithin(active, surface.element) : null, active);
      const frame = machine.advance(dt);
      moving = frame.moving;
      const shapes = highlightShapes(frame, corners, tint ? resolveColor(tint, surface.element) : null, concentric ? surface : null);
      if (!sameShapes(previous, shapes)) {
        previous = shapes;
        surface.setShapes(shapes, layer);
      }
      return moving;
    }, { movesLayout: false });
    return () => {
      stop();
      surface.setShapes([], layer);
    };
  });

  $effect(() => {
    void [target, radius, concentric, tint];
    dirty = true;
    untrack(() => readScene?.()?.requestFrame());
  });
</script>
