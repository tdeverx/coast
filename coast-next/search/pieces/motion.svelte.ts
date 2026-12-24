import { untrack } from 'svelte';
import { useMaterialScene } from '../../../coastal/materials/liquid-glass/scene-context';
import { motions, spring, type MotionName } from '../../../coastal/tokens/motion';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
type Way = { direction?: 'in' | 'out' | 'both' };

/**
 * The three movements for whatever stands in or on glass. Every step is written by the glass's own frame,
 * so what moves and the glass around it are always drawn together. Call it while a component is being made.
 */
export function useMotion() {
  const read = useMaterialScene();

  /** Calls `write` in the glass's frame until it says it is done. */
  function run(write: () => boolean) {
    const scene = read?.();
    if (scene) {
      const stop = scene.animate(() => { const more = write(); if (!more) { stop(); scene.requestFrame(); } return more; }, { movesLayout: true });
      return stop;
    }
    let id = requestAnimationFrame(function step() { if (write()) id = requestAnimationFrame(step); });
    return () => cancelAnimationFrame(id);
  }

  /** A Svelte transition that keeps the time, while `write` moves the element. */
  function moved(node: HTMLElement, delay: number, move: MotionName, at: (u: number) => string, way: Way) {
    if (still()) return { duration: 0 };
    const { duration, ease } = spring(motions[move]);
    let now = 0, running: (() => void) | undefined;
    const write = () => {
      const done = !node.isConnected || now === 1;
      node.style.opacity = done ? '' : String(Math.max(0, Math.min(1, now)));
      node.style.translate = done ? '' : at(1 - now);
      if (done || now === 0) running = undefined;
      return !!running;
    };
    if (way.direction !== 'out') write();
    return { duration, delay, easing: ease, tick: (t: number) => { now = t; running ??= run(write); } };
  }

  return {
    /** Something arriving. The next one along waits a step. */
    arrive(node: HTMLElement, { i = 0, move = 'push', along = 'y' }: { i?: number; move?: MotionName; along?: 'x' | 'y' } = {}, way: Way = {}) {
      const { travel, step } = motions[move];
      return moved(node, i * step, move, (u) => (along === 'x' ? `${-u * travel}px` : `0 ${-u * travel}px`), way);
    },
    /** A drop coming out of the one before it, and going back in. */
    emerge(node: HTMLElement, { i = 0 }: { i?: number } = {}, way: Way = {}) {
      const far = node.offsetLeft;
      return moved(node, i * motions.push.step, 'push', (u) => `${-u * far}px`, way);
    },
    /** Whenever `when` changes, the element goes from the size it had to the size it now wants, with push. */
    grows(element: () => HTMLElement | undefined, when: () => unknown) {
      type Size = { width: number; height: number };
      let before: Size | undefined, stop: (() => void) | undefined;
      const size = (node: HTMLElement): Size => ({ width: node.offsetWidth, height: node.offsetHeight });
      const set = (node: HTMLElement, value?: Size) => Object.assign(node.style, value ? { width: `${value.width}px`, height: `${value.height}px`, minHeight: '0px' } : { width: '', height: '', minHeight: '' });
      $effect.pre(() => { when(); const node = untrack(element); if (node) before = size(node); });
      $effect(() => {
        when();
        const node = untrack(element), from = before;
        if (!node || !from || still()) return;
        stop?.();
        set(node);
        const to = size(node);
        if (Math.abs(from.width - to.width) < 1 && Math.abs(from.height - to.height) < 1) return;
        const { duration, ease } = spring(motions.push), start = performance.now();
        set(node, from);
        stop = run(() => {
          const t = (performance.now() - start) / duration, p = ease(t);
          set(node, t < 1 ? { width: Math.max(0, from.width + (to.width - from.width) * p), height: Math.max(0, from.height + (to.height - from.height) * p) } : undefined);
          return t < 1;
        });
      });
      $effect(() => () => stop?.());
    },
  };
}
