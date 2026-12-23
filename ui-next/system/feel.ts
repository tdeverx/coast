// One spring drives everything that moves inside an exploration: opening, page
// changes, rows arriving, things being let go of. An exploration picks its spring
// and its page change once, here, and nothing else in it may set a time or curve.
import { getContext, setContext } from 'svelte';
import type { TransitionConfig } from 'svelte/transition';

export type PageMove = 'push' | 'focus' | 'lift' | 'turn' | 'zoom';
export type Feel = { response: number; bounce: number; travel: number; step: number; page: PageMove };
export type Moves = ReturnType<typeof makeMoves>;

export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function makeMoves(feel: Feel) {
  const zeta = 1 - feel.bounce, omega = 2 * Math.PI / feel.response;
  const seconds = Math.log(400) / (zeta * omega);
  const damped = omega * Math.sqrt(Math.max(1e-6, 1 - zeta * zeta));
  const ease = (t: number) => {
    if (t <= 0) return 0; if (t >= 1) return 1;
    const s = t * seconds;
    return 1 - Math.exp(-zeta * omega * s) * (Math.cos(damped * s) + zeta * omega / damped * Math.sin(damped * s));
  };
  const duration = Math.round(seconds * 1000);
  const curve = `linear(${Array.from({ length: 41 }, (_, i) => ease(i / 40).toFixed(4)).join(',')})`;
  const fade = (t: number) => Math.min(1, Math.max(0, t * 2.4));
  return {
    feel, ease, duration, curve,
    /** The same spring for anything a finger or pointer can hold. */
    spring: { stiffness: .01097 / feel.response ** 2, damping: Math.min(.95, .2094 * zeta / feel.response) },
    css: `--move:${duration}ms ${curve};--move-time:${duration}ms;--move-curve:${curve};--travel:${feel.travel}px;--step:${feel.step}ms`,
    /** Arrive: rows and tiles, one after the other. */
    arrive(_node: Element, { i = 0, y = feel.travel, x = 0 }: { i?: number; y?: number; x?: number } = {}): TransitionConfig {
      if (reduced()) return { duration: 0 };
      return { duration, delay: i * feel.step, css: t => { const k = 1 - ease(t); return `opacity:${fade(t)};transform:translate3d(${x * k}px,${y * k}px,0)`; } };
    },
    /** Fold: something is answered or dismissed and its neighbours close up. */
    fold(node: Element, { gap = 8 }: { gap?: number } = {}): TransitionConfig {
      if (reduced()) return { duration: 0 };
      const h = (node as HTMLElement).offsetHeight;
      return { duration: duration * .8, css: t => { const k = ease(t); return `height:${Math.max(0, h * k)}px;margin-bottom:${(k - 1) * gap}px;opacity:${fade(t)};transform:scale(${.94 + .06 * k});overflow:hidden`; } };
    },
    /** Pop: badges, menus and small panels growing from where they were asked for. */
    pop(_node: Element, { from = .9 }: { from?: number } = {}): TransitionConfig {
      if (reduced()) return { duration: 0 };
      return { duration, css: t => `opacity:${fade(t)};transform:scale(${from + (1 - from) * ease(t)})` };
    },
    flip: { duration: reduced() ? 0 : duration, easing: ease }
  };
}
const key = Symbol('moves');
export const setMoves = (moves: () => Moves) => setContext(key, moves);
export const useMoves = () => (getContext(key) as () => Moves)();
