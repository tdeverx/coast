// Framework-neutral bridge to the upstream scene's native motion clock and compositor.
import type { GlassScene } from '../vendor';
import { writeInline, type GlidePlan, type GlideStyle } from '../vendor/scene/ios/glide';
export { pressBodies, pressAhead } from '../controls/press-state';

export type RefObject<T> = { current: T };
export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function glideStyle(scene: GlassScene | null, element: HTMLElement, style: GlideStyle | null, plan?: GlidePlan) {
  if (scene) scene.glide(element, style, plan);
  else if (style) writeInline(element, style);
}
export function runMotion(scene: GlassScene | null, tick: (now: number) => boolean, movesLayout = false) {
  if (scene && !scene.error) {
    const stop = scene.animate((now) => {
      const moving = tick(now);
      if (!moving) stop();
      return moving;
    }, { movesLayout });
    return stop;
  }
  let frame = requestAnimationFrame(step);
  function step(now: number) {
    if (tick(now)) frame = requestAnimationFrame(step);
  }
  return () => cancelAnimationFrame(frame);
}
