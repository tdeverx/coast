import { useMaterialScene } from '../scene-context';
import { sameShapes, type GlassSurfaceHandle, type SurfaceOptions, type Rect } from '../vendor';

/** Shared lifecycle for Svelte ports that need to submit shapes directly to the worker. */
export function useSurface(read: () => HTMLElement | undefined, options: () => SurfaceOptions) {
  const getScene = useMaterialScene();
  let handle = $state.raw<GlassSurfaceHandle>();
  $effect(() => {
    const scene = getScene?.();
    const node = read();
    if (!scene || !node) return;
    const surface = scene.addSurface(node);
    handle = surface;
    return () => surface.remove();
  });
  $effect(() => {
    handle?.update(options());
  });
  return { scene: () => getScene?.(), handle: () => handle };
}

export function localRect(node: HTMLElement, host: HTMLElement): Rect {
  const bounds = host.getBoundingClientRect();
  const rect = node.getBoundingClientRect();
  const sx = host.offsetWidth / (bounds.width || 1);
  const sy = host.offsetHeight / (bounds.height || 1);
  return {
    x: (rect.x - bounds.x) * sx,
    y: (rect.y - bounds.y) * sy,
    width: rect.width * sx,
    height: rect.height * sy,
  };
}

export function installShapes(
  surface: GlassSurfaceHandle,
  layer: string,
  step: (now: number, dt: number) => { shapes: Parameters<GlassSurfaceHandle['setShapes']>[0]; moving: boolean },
) {
  let last: Parameters<GlassSurfaceHandle['setShapes']>[0] = [];
  return (now: number, dt: number) => {
    const { shapes, moving } = step(now, dt);
    if (!sameShapes(last, shapes)) {
      surface.setShapes(shapes, layer);
      last = shapes;
    }
    return moving;
  };
}
