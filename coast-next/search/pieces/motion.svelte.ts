import { untrack } from 'svelte';
import { useLink } from '../../../coastal/materials/linked.svelte';
import { motions } from '../../../coastal/tokens/motion';
import { createSpring, springSet, springTo, stepSpring } from '../../../coastal/materials/liquid-glass/vendor';

/**
 * The bar is as wide as its words at rest, and has a width of its own open. Between the two the glass glides, on push.
 * How high it is follows from what is in it, so that is left to the kit's Swap. Call it while the piece is being made.
 */
export function useWidth() {
  const link = useLink();
  return (element: () => HTMLElement | undefined, open: () => boolean) => {
    let before: number | undefined, stop = () => {};
    const width = (node: HTMLElement, value = '') => { node.style.width = value; return node.offsetWidth; };
    $effect.pre(() => { open(); before = untrack(element)?.offsetWidth; });
    $effect(() => {
      open();
      const node = untrack(element), from = before;
      if (!node || from === undefined || link.still) return;
      stop();
      const { response, bounce } = motions.push, clock = createSpring();
      springSet(clock, 0);
      springTo(clock, 1, { response, dampingRatio: 1 - bounce });
      node.style.width = `${from}px`;
      stop = link.run((dt) => {
        const on = stepSpring(clock, dt), to = width(node);
        // The words at rest may still be finding their own width, so it is asked again each time.
        if (on) node.style.width = `${from + (to - from) * clock.value}px`;
        return on;
      });
    });
    $effect(() => () => stop());
  };
}
