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
    /** New inside the glass: it comes into focus where it is, like the kit's `focus`, but from the moment it is made. */
    arrive: (): Attachment<HTMLElement> => (node) => untrack(() => {
      if (link.still) return;
      const clock = spring('refocus');
      const write = () => { node.style.opacity = clock.value.toFixed(4); node.style.filter = `blur(${((1 - clock.value) * motions.refocus.travel).toFixed(2)}px)`; };
      const rest = () => { node.style.opacity = ''; node.style.filter = ''; };
      write();
      return link.run((dt) => { const on = stepSpring(clock, dt); if (on) write(); else rest(); return on; });
    }),
    /** Whenever `when` changes, the element goes from the size and corner it had to the ones it now wants, also when those still move. */
    grows(element: () => HTMLElement | undefined, when: () => unknown, move: () => MotionName = () => 'push') {
      type Size = { width: number; height: number; corner: number };
      let before: Size | undefined, stop: (() => void) | undefined;
      const size = (node: HTMLElement): Size => ({ width: node.offsetWidth, height: node.offsetHeight, corner: Math.min(parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0, node.offsetHeight / 2) });
      const set = (node: HTMLElement, value?: Size) => { node.style.width = value ? `${value.width}px` : ''; node.style.height = value ? `${value.height}px` : ''; node.style.borderRadius = value ? `${value.corner}px` : ''; };
      $effect.pre(() => { when(); const node = untrack(element); if (node) before = size(node); });
      $effect(() => {
        when();
        const node = untrack(element), from = before;
        if (!node || !from || link.still) return;
        stop?.(); set(node);
        let to = size(node);
        if (Math.abs(from.width - to.width) < 1 && Math.abs(from.height - to.height) < 1) return;
        const clock = spring(move()), between = (a: number, b: number) => Math.max(0, a + (b - a) * clock.value);
        set(node, from);
        stop = link.run((dt) => {
          const on = stepSpring(clock, dt);
          set(node);
          if (on) { to = size(node); set(node, { width: between(from.width, to.width), height: between(from.height, to.height), corner: between(from.corner, to.corner) }); }
          return on;
        });
      });
      $effect(() => () => stop?.());
    },
  };
}
