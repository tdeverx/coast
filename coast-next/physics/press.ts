// Stands in for vendor/motion/press.ts on this page: the kit's own and the even one side by side, both told everything, so the switch takes hold at once.
import * as kit from '../../coastal/materials/liquid-glass/vendor/motion/press';
import { createEvenMachine, even, reach } from './even';
import { take } from './take';

export { pressScale, pressShapes } from '../../coastal/materials/liquid-glass/vendor/motion/press';
export type { PressFrame, PressMachine, PressOptions } from '../../coastal/materials/liquid-glass/vendor/motion/press';

/** The room a lifted lens needs, for whichever of them takes most. */
export const pressedHalfHeight: typeof kit.pressedHalfHeight = (width, height, half, travel) => {
  const grows = 1 + (1.25 * (2 * reach(width, height) + 1.5 * even.end)) / Math.max(1, height);
  return Math.max(kit.pressedHalfHeight(width, height, half, travel), half * grows + 1.25 * even.end);
};

export function createPressMachine(options: kit.PressOptions = {}): kit.PressMachine {
  const own = kit.createPressMachine(options), other = createEvenMachine(() => take.now === 'shape', options), both = [own, other];
  const now = () => (take.now === 'today' ? own : other);
  return {
    get pressed() { return own.pressed; },
    // A number no other take has, so nothing goes on with what it foresaw.
    get revision() { return own.revision * 3 + ['today', 'edges', 'shape'].indexOf(take.now); },
    save() { const back = both.map((one) => one.save()); return () => { for (const one of back) one(); }; },
    size(...to) { for (const one of both) one.size(...to); },
    like(...to) { for (const one of both) one.like(...to); },
    press(...to) { for (const one of both) one.press(...to); },
    move(...to) { for (const one of both) one.move(...to); },
    release() { for (const one of both) one.release(); },
    hover(...to) { for (const one of both) one.hover(...to); },
    nudge(...to) { for (const one of both) one.nudge(...to); },
    advance(dt) {
      const frames = new Map(both.map((one) => [one, one.advance(dt)]));
      return { ...frames.get(now())!, moving: [...frames.values()].some(({ moving }) => moving) };
    },
  };
}
