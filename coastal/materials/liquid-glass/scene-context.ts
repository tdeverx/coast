import { getContext, setContext } from 'svelte';
import type { GlassScene } from './vendor';

const key = Symbol('coast-liquid-glass'), running = Symbol('coast-glass-running');

export function provideMaterialScene(read: () => GlassScene | undefined) {
  setContext(key, read);
}

/** Whether the renderer runs. It rests while there is nothing for it to draw. */
export const provideRunning = (read: () => boolean) => setContext(running, read);
export const useRunning = () => getContext<(() => boolean) | undefined>(running) ?? (() => false);

export function useMaterialScene() {
  return getContext<(() => GlassScene | undefined) | undefined>(key);
}
