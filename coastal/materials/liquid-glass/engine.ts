// Svelte-side equivalent of the upstream React scene's lazy loader (MIT; see vendor/LICENSE).
import { createGlassScene, primeEngineModules } from './vendor/scene/scene';

type Engine = typeof createGlassScene;
let loading: Promise<Engine> | undefined;
let loaded: Engine | undefined;

export function getGlassEngine(presentation?: "direct") {
  return presentation === "direct" ? createGlassScene : loaded;
}

export function loadGlassEngine() {
  return loading ??= Promise.all([
    import('./vendor/render/client').then((renderer) => {
      renderer.warmRenderWorker();
      return renderer;
    }),
    import('./vendor/capture'),
  ]).then(([renderer, capture]) => {
    primeEngineModules(renderer.createRenderClient, capture.createCapture);
    loaded = createGlassScene;
    return loaded;
  }, (error: unknown) => {
    loading = undefined;
    throw error;
  });
}

export function preloadGlassEngine() {
  if (typeof window === 'undefined') return;
  const warm = loaded
    ? import('./vendor/render/client').then((renderer) => renderer.warmRenderWorker())
    : loadGlassEngine();
  void warm.catch(() => {
    // A later MaterialScene retries or uses the fallback.
  });
}
