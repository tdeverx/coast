import { useLink } from './linked.svelte';
import { createSpring, springSet, springTo, stepSpring } from './liquid-glass/vendor';
import { springOf, type MotionName } from '../tokens/motion';

/**
 * One number on one of the three springs, moved in step with the glass. For a piece that works out its own
 * geometry from it. `write` puts the number on the page. Call it while the piece is being made.
 */
export function useSpring(name: MotionName, start: number, write: () => void) {
  const link = useLink(), spring = createSpring(start), feel = springOf(name);
  let stop: (() => void) | undefined;
  return {
    get value() { return spring.value; },
    /** Travels there. Turned round halfway, it carries on from where it is. */
    to(target: number) {
      stop?.();
      if (link.still) return this.at(target);
      springTo(spring, target, feel);
      stop = link.run((dt) => {
        const on = stepSpring(spring, dt);
        write();
        return on;
      });
    },
    /** Is there at once, for a finger that holds it. */
    at(value: number) {
      stop?.();
      springSet(spring, value);
      stop = link.run(() => {
        write();
        return false;
      });
    },
    stop: () => stop?.(),
  };
}
