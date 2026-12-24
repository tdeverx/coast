import { untrack } from 'svelte';
import type { Attachment } from 'svelte/attachments';
import { useLink } from '../../../coastal/materials/linked.svelte';
import { motions, type MotionName } from '../../../coastal/tokens/motion';
import { createSpring, springSet, springTo, stepSpring } from '../../../coastal/materials/liquid-glass/vendor';

/** Two movements the kit does not offer yet, on its own link to the glass. Call it while a piece is being made. */
export function useArrivals() {
  const link = useLink();
  const spring = (name: MotionName) => {
    const { response, bounce } = motions[name], value = createSpring();
    springSet(value, 0); springTo(value, 1, { response, dampingRatio: 1 - bounce });
    return value;
  };
  return {
    /** Something arriving. The next one along waits a step. */
    arrive: (i = 0, along: 'x' | 'y' = 'y', move: MotionName = 'push'): Attachment<HTMLElement> => (node) => untrack(() => {
      if (link.still) return;
      const { travel, step } = motions[move], clock = spring(move);
      let wait = (i * step) / 1000;
      const write = () => { const far = `${((clock.value - 1) * travel).toFixed(2)}px`; node.style.opacity = String(Math.min(1, clock.value)); node.style.translate = along === 'x' ? far : `0 ${far}`; };
      write();
      return link.run((dt) => {
        if (wait > 0) { wait -= dt; return true; }
        const on = stepSpring(clock, dt);
        if (on) write(); else { node.style.opacity = ''; node.style.translate = ''; }
        return on;
      });
    }),
    /** Whenever `when` changes, the element goes from the size, corner and place it had to the ones it now wants. */
    grows(element: () => HTMLElement | undefined, when: () => unknown, move: () => MotionName = () => 'push') {
      type Size = { width: number; height: number; corner: number; left: number };
      let before: Size | undefined, stop: (() => void) | undefined;
      const size = (node: HTMLElement): Size => ({ width: node.offsetWidth, height: node.offsetHeight, corner: Math.min(parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0, node.offsetHeight / 2), left: node.offsetLeft - (node.parentElement?.offsetLeft ?? 0) });
      const set = (node: HTMLElement, value?: Size) => { node.style.width = value ? `${value.width}px` : ''; node.style.height = value ? `${value.height}px` : ''; node.style.borderRadius = value ? `${value.corner}px` : ''; node.style.marginLeft = value ? `${value.left}px` : ''; };
      $effect.pre(() => { when(); const node = untrack(element); if (node) before = size(node); });
      $effect(() => {
        when();
        const node = untrack(element), from = before;
        if (!node || !from || link.still) return;
        stop?.(); set(node);
        const to = size(node);
        if (Math.abs(from.width - to.width) < 1 && Math.abs(from.height - to.height) < 1) return;
        const clock = spring(move()), between = (a: number, b: number) => Math.max(0, a + (b - a) * clock.value);
        set(node, from);
        stop = link.run((dt) => {
          const on = stepSpring(clock, dt);
          set(node, on ? { width: between(from.width, to.width), height: between(from.height, to.height), corner: between(from.corner, to.corner), left: between(from.left, to.left) } : undefined);
          return on;
        });
      });
      $effect(() => () => stop?.());
    },
  };
}
