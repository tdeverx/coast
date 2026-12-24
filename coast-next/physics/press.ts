// Stands in for vendor/motion/press.ts on this page: the kit's own, the even one, one that moves everything exactly as the round button, and two that move large glass as a small model of itself.
// All are told everything, so the switch takes hold at once.
import * as kit from '../../coastal/materials/liquid-glass/vendor/motion/press';
import { fromBox } from '../../coastal/materials/liquid-glass/vendor/core/geometry';
import { createEvenMachine, even, reach } from './even';
import { along, createModelMachine, further } from './model';
import { take, takes } from './take';

export { pressScale, pressShapes } from '../../coastal/materials/liquid-glass/vendor/motion/press';
export type { PressFrame, PressMachine, PressOptions } from '../../coastal/materials/liquid-glass/vendor/motion/press';

/** The round button. Nothing here is worked out from any other size. */
const BUTTON = 44;

/** The kit's round button, whose every px is handed to a piece of any size. */
export function createSameMachine(options: kit.PressOptions = {}): kit.PressMachine {
  const button = kit.createPressMachine(options);
  button.size(BUTTON, BUTTON);
  let width = 0, height = 0, resized = 0, origin = { x: 0, y: 0 };
  return {
    get pressed() { return button.pressed; },
    get revision() { return button.revision + resized; },
    save: () => button.save(),
    size(w, h) { if (w !== width || h !== height) { width = w; height = h; resized += 1; } },
    like() {},
    press(point) { origin = point ?? { x: width / 2, y: height / 2 }; button.press(); },
    move(point) { button.move({ x: along(point.x, origin.x, width, BUTTON), y: along(point.y, origin.y, height, BUTTON) }); },
    release: () => button.release(),
    hover: (on) => button.hover(on),
    nudge: (x, y, hit) => button.nudge(x, y, hit),
    advance(dt) {
      const { body, scale, light, moving } = button.advance(dt), short = Math.min(width, height);
      const w = Math.max(1, width + body.width - BUTTON), h = Math.max(1, height + body.height - BUTTON);
      const grown = (scale - 1) * BUTTON;
      return {
        body: fromBox({ x: width / 2 + body.x + body.width / 2 - BUTTON / 2, y: height / 2 + body.y + body.height / 2 - BUTTON / 2, width: w, height: h }),
        scale: 1 + grown / Math.max(1, width, height), radiusScale: short > 0 ? Math.min(w, h) / short : 1, light, moving, grown,
      } as kit.PressFrame;
    },
  };
}

/** The room a lifted lens needs, for whichever of them takes most. */
export const pressedHalfHeight: typeof kit.pressedHalfHeight = (width, height, half, travel) => {
  const grows = 1 + (1.25 * (2 * reach(width, height) + 1.5 * even.end)) / Math.max(1, height);
  return Math.max(kit.pressedHalfHeight(width, height, half, travel), half * grows + 1.25 * even.end, half * (1 + (1.25 * 16) / Math.max(1, height)) + 32,
    half * (1 + (1.25 * 16 * further(width, height, 1 / 3)) / Math.max(1, width, height)) + 32);
};

export function createPressMachine(options: kit.PressOptions = {}): kit.PressMachine {
  const own = kit.createPressMachine(options), even = createEvenMachine(() => take.now === 'shape', options);
  const ways = { today: own, small: createModelMachine(0, options), natural: createModelMachine(1 / 3, options), exact: createSameMachine(options), edges: even, shape: even };
  const all = [...new Set(Object.values(ways))];
  return {
    get pressed() { return own.pressed; },
    // A number no other take has, so nothing goes on with what it foresaw.
    get revision() { return all.reduce((sum, one) => sum + one.revision, 0) * takes.length + takes.indexOf(take.now); },
    save() { const back = all.map((one) => one.save()); return () => { for (const one of back) one(); }; },
    size(...to) { for (const one of all) one.size(...to); },
    like(...to) { for (const one of all) one.like(...to); },
    press(...to) { for (const one of all) one.press(...to); },
    move(...to) { for (const one of all) one.move(...to); },
    release() { for (const one of all) one.release(); },
    hover(...to) { for (const one of all) one.hover(...to); },
    nudge(...to) { for (const one of all) one.nudge(...to); },
    advance(dt) {
      const frames = new Map(all.map((one) => [one, one.advance(dt)]));
      return { ...frames.get(ways[take.now])!, moving: [...frames.values()].some(({ moving }) => moving) };
    },
  };
}
