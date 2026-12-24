import { curve } from '../tokens/materials';
import { progressiveRamp } from './liquid-glass/vendor/render/progressive';

/**
 * The shape of the light: a soft band across the middle of its box, rising and falling on the kit's one curve.
 * `--half` and `--turn` are worked out from the tokens in Shimmer.svelte.
 */
const steps = Array.from({ length: 17 }, (_, i) => i / 8 - 1);
export const band = `linear-gradient(var(--turn), ${steps
  .map((at) => `color-mix(in srgb, var(--canvas) ${(progressiveRamp(1 - Math.abs(at), curve) * 100).toFixed(2)}%, transparent) calc(50% + var(--half) * ${at})`).join(', ')})`;

/**
 * Puts the sweep on the clock. Everything that shimmers for a while runs on one clock, whenever it began,
 * so it moves together. Under a pointer it starts at once instead, with the light already on the leading edge.
 */
export function sweep(light: HTMLElement, box: HTMLElement, now: boolean) {
  const running = light.getAnimations({ subtree: true }).filter((animation) => 'animationName' in animation);
  const entered = box.offsetWidth / 2 / (box.offsetWidth + light.offsetWidth);
  for (const animation of running) {
    if (now) animation.currentTime = entered * Number(animation.effect!.getComputedTiming().duration);
    else animation.startTime = 0;
  }
}

const seen = new WeakMap<Element, (near: boolean) => void>();
let observer: IntersectionObserver | undefined;
/** Whether something is on the screen. One observer for all of them. */
export function onScreen(node: Element, tell: (near: boolean) => void) {
  observer ??= new IntersectionObserver((entries) => { for (const entry of entries) seen.get(entry.target)?.(entry.isIntersecting); });
  seen.set(node, tell);
  observer.observe(node);
  return () => { seen.delete(node); observer!.unobserve(node); };
}

export type Held = { over: boolean; held: boolean };
/** Follows the control something stands in: a pointer over it, switched on, or busy. */
export function follow(control: Element, tell: (state: Held) => void) {
  let over = false;
  const say = () => tell({ over, held: ['aria-pressed', 'aria-checked', 'aria-busy'].some((state) => control.getAttribute(state) === 'true') });
  const enter = (event: Event) => { over = (event as PointerEvent).pointerType !== 'touch'; say(); };
  const leave = () => { over = false; say(); };
  const states = new MutationObserver(say);
  states.observe(control, { attributes: true, attributeFilter: ['aria-pressed', 'aria-checked', 'aria-busy'] });
  control.addEventListener('pointerenter', enter);
  control.addEventListener('pointerleave', leave);
  say();
  return () => {
    states.disconnect();
    control.removeEventListener('pointerenter', enter);
    control.removeEventListener('pointerleave', leave);
  };
}
