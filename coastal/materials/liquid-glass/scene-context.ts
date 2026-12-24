import { getContext, setContext } from 'svelte';
import type { GlassScene } from './vendor';

const key = Symbol('coast-liquid-glass');

export function provideMaterialScene(read: () => GlassScene | undefined) {
  setContext(key, read);
}

export function useMaterialScene() {
  return getContext<(() => GlassScene | undefined) | undefined>(key);
}

/** True when a MaterialScene provides context, before or after renderer readiness. */
export const useHasGlassScene = () => useMaterialScene() !== undefined;
