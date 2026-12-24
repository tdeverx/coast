import { untrack } from 'svelte';
import { sameSurfaceOptions } from './surface-options';
import { useMaterialScene } from './scene-context';
import { useMaterialGroup, useMaterialSurface } from './surface-context';
import type { GlassSurfaceHandle, GlassTone, SurfaceOptions, TelemetryReport } from './vendor';

export function useMaterialTone(surface?: () => GlassSurfaceHandle | undefined) {
  const read = surface ?? useMaterialSurface();
  let tone = $state<GlassTone>();
  $effect(() => {
    const handle = read?.();
    tone = handle?.tone;
    return handle?.onTone((next) => tone = next);
  });
  return () => tone;
}

export function useMaterialTelemetry() {
  const read = useMaterialScene();
  let report = $state.raw<TelemetryReport>();
  $effect(() => {
    const scene = read?.();
    if (!scene) return;
    return scene.telemetry.subscribe((next) => report = next);
  });
  return () => report;
}

export { preloadGlassEngine } from './engine';

/** Svelte counterpart of useGlassSurface: attach its ref and read the handle reactively. */
export function useGlassSurface(options: () => SurfaceOptions) {
  const readScene = useMaterialScene();
  const group = useMaterialGroup();
  let node = $state<HTMLElement>();
  let handle = $state.raw<GlassSurfaceHandle>();
  let previous: SurfaceOptions | undefined;

  $effect(() => {
    const scene = readScene?.();
    const element = node;
    if (!element || (!group && !scene)) return;
    const initial = untrack(options);
    const owned = group ? group.addSurface(element, initial) : scene!.addSurface(element, initial);
    previous = group ? undefined : initial;
    handle = owned;
    return () => {
      owned.remove();
      handle = undefined;
      previous = undefined;
    };
  });

  $effect(() => {
    const surface = handle;
    const next = options();
    if (!surface || (previous && sameSurfaceOptions(previous, next))) return;
    surface.update(next);
    previous = next;
  });

  return {
    get element() { return node; },
    get surface() { return handle; },
    attach(element: HTMLElement) {
      node = element;
      return () => { if (node === element) node = undefined; };
    },
  };
}
