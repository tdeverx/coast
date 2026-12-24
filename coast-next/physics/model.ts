// Large glass, moved by a small model of itself.
//
// The kit already has one rule for everything shorter than 120 px, and that is the one people like. So a longer piece is given a model
// with the same proportions that is just that long, the kit moves the model, and every px of it is handed to the piece.
// Two movements look the same at two sizes when their numbers without a unit are the same: how much it swings on (the damping), how far
// against how far, how long against how long. The model keeps all of them, and only two rulers may be longer:
//   how far:  (length / 120) ^ power    0 is the same px for all, 1 the same share of its size
//   how long: the square root of that   a push of the same strength needs that long to go that far
import * as kit from '../../coastal/materials/liquid-glass/vendor/motion/press';
import { fromBox } from '../../coastal/materials/liquid-glass/vendor/core/geometry';

/** Where the kit's rule for small glass ends. */
const LONGEST = 119.99;

export const further = (width: number, height: number, power: number) => Math.max(1, Math.max(width, height) / 120) ** power;

/** Where a hand would be on something `other` long that has gone as far past its edge. What stays inside counts for a quarter, as in the kit. */
export function along(p: number, start: number, length: number, other: number) {
  const clamp = (value: number) => Math.min(length, Math.max(0, value)), travel = p - start;
  const far = Math.abs(travel) - 0.75 * Math.abs(clamp(p) - clamp(start)), half = other / 2;
  return half + Math.sign(travel) * (far <= half / 4 ? far * 4 : far + 0.75 * half);
}

export function createModelMachine(power: number, options: kit.PressOptions = {}): kit.PressMachine {
  const model = kit.createPressMachine(options);
  let width = 0, height = 0, w = 0, h = 0, far = 1, resized = 0, origin = { x: 0, y: 0 }, as: { width: number; height: number } | undefined;
  const fit = () => {
    const share = Math.min(1, LONGEST / Math.max(1, width, height)), to = as ?? { width, height };
    w = width * share; h = height * share; far = further(to.width, to.height, power); resized += 1;
    model.size(w, h);
  };
  return {
    get pressed() { return model.pressed; },
    get revision() { return model.revision + resized; },
    save: () => model.save(),
    size(to, tall) { if (to !== width || tall !== height) { width = to; height = tall; fit(); } },
    like(size) { as = size; fit(); },
    press(point) { origin = point ?? { x: width / 2, y: height / 2 }; model.press(); },
    move(point) { model.move({ x: along(point.x, origin.x, width, w), y: along(point.y, origin.y, height, h) }); },
    release: () => model.release(),
    hover: (on) => model.hover(on),
    // The px come back further and later, so a push in px per second is handed on a little weaker.
    nudge: (x, y, hit) => model.nudge(x / Math.sqrt(far), y / Math.sqrt(far), hit),
    advance(dt) {
      const { body, scale, light, moving } = model.advance(dt / Math.sqrt(far)), long = Math.max(1, width, height), short = Math.min(width, height);
      const wide = Math.max(1, width + (body.width - w) * far), high = Math.max(1, height + (body.height - h) * far);
      return {
        body: fromBox({ x: width / 2 + (body.x + body.width / 2 - w / 2) * far, y: height / 2 + (body.y + body.height / 2 - h / 2) * far, width: wide, height: high }),
        scale: 1 + ((scale - 1) * Math.max(w, h) * far) / long, radiusScale: short > 0 ? Math.min(wide, high) / short : 1, light, moving,
      };
    },
  };
}
