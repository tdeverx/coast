<script lang="ts">
  // Upstream callout motion lifecycle, adapted to Svelte effects (MIT; see vendor/LICENSE).
  import type { Rect, Shape } from '../vendor';
  import { sameShapes } from '../vendor/motion/shape';
  import { panelAnimationId } from '../vendor/scene/ios/panel';
  import { useMaterialScene } from '../scene-context';
  import { rectWithin, useMaterialSurface } from '../surface-context';
  import { pressBodies } from '../controls/press-state';
  import { calloutShapes, tipRect } from './geometry';

  let { target, radius, held }: {
    target?: Element | null;
    radius: number;
    held?: () => readonly Shape[] | null;
  } = $props();
  const readScene = useMaterialScene();
  const readSurface = useMaterialSurface();

  $effect(() => {
    const scene = readScene?.();
    const surface = readSurface?.();
    const anchor = target;
    if (!scene || !surface || !anchor) return;
    let previous: readonly Shape[] = [];
    let lastPressed: Rect | undefined;
    let sleeping = false;
    let lastSize: typeof surface.size | undefined;
    let lastRadii: typeof surface.radii | undefined;
    const corner = radius;
    const retained = held;
    const stop = scene.animate(() => {
      const body = pressBodies.get(anchor);
      if (
        sleeping && body === lastPressed && surface.size === lastSize &&
        surface.radii === lastRadii && !scene.layoutChanged &&
        !surface.element.ownerDocument.getAnimations?.().some((a) => a.playState === 'running' && a.id !== panelAnimationId)
      ) return false;
      lastPressed = body;
      lastSize = surface.size;
      lastRadii = surface.radii;
      const moving = retained?.();
      const at = anchor.isConnected ? rectWithin(anchor, surface.element) : null;
      const targetBox = at && body ? { ...body, x: at.x + body.x, y: at.y + body.y } : at;
      const shapes = moving ?? calloutShapes(surface.size, surface.radii, targetBox ? tipRect(surface.size, corner, targetBox) : null);
      if (!sameShapes(previous, shapes)) {
        previous = shapes;
        surface.setShapes(shapes, 'callout');
      }
      sleeping = !moving;
      return !!moving;
    }, { movesLayout: false });
    return () => {
      stop();
      surface.setShapes([], 'callout');
    };
  });
</script>
