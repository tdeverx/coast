// A logo that comes from somewhere else, made so that it can be read on the ground it stands on. Its own colours stay wherever they can be.
import { apart, type Colour } from '../materials/readable';

/** by hand: the four numbers a pixel has, the last of them how much of it is there, and as bright as one gets */
const PIXEL = 4, THERE = 3, FULL = 255;
/** How far apart something is from its ground, when it is lost there and when it is plain to see. by hand: from where on a red stays red and a navy does not */
const LOST = 2, SEEN = 3.5;
/** by hand: from here on something is the light in between, like the paper behind a drawing, and not a colour of its own */
const BETWEEN = 9, PALE = 0.25;
/** by hand: a colour this strong, like a yellow, is seen on a light page however light it is */
const STRONG = 0.6;
/** by hand: this much of its edge is lost before anything is done about it */
const ENOUGH = 0.15;
const share = (value: number, from: number, to: number) => Math.min(1, Math.max(0, (value - from) / (to - from)));

/**
 * Changes the pixels where a logo would be lost on `ground`, and says what came of it.
 * What is lost gets the `ink` of the words around it. What it goes round, like the paper in a drawing or light letters in a dark box, is left open, so the drawing is still one.
 * `kept`: it can be read as it is. `changed`: now it can. `none`: it is a whole picture with nothing see-through, so it is no logo to stand on anything.
 */
export function readableOn(pixels: Uint8ClampedArray, width: number, ink: Colour, ground: Colour): 'kept' | 'changed' | 'none' {
  const many = pixels.length / PIXEL, there = (at: number) => pixels[at * PIXEL + THERE]! >= FULL / 2;
  const far = new Float32Array(many), open = new Uint8Array(many), way: number[] = [];
  const day = apart(ground, [0, 0, 0, 1]) > apart(ground, [1, 1, 1, 1]);
  let clear = 0;
  for (let at = 0; at < many; at++) {
    const [r, g, b] = [pixels[at * PIXEL]!, pixels[at * PIXEL + 1]!, pixels[at * PIXEL + 2]!].map((part) => part / FULL) as [number, number, number];
    far[at] = apart([r, g, b, 1], ground);
    if (!there(at)) { clear++; open[at] = 1; way.push(at); } else {
      const strength = Math.max(r, g, b) - Math.min(r, g, b);
      if (strength > PALE) far[at] = Math.min(BETWEEN - 1, Math.max(far[at]!, day && strength > STRONG ? SEEN : 0));
    }
  }
  if (!clear) return 'none';
  const beside = (at: number) => [at % width ? at - 1 : -1, at % width < width - 1 ? at + 1 : -1, at - width, at + width].filter((one) => one >= 0 && one < many);
  let edge = 0, lost = 0;
  for (let at = 0; at < many; at++) if (there(at) && beside(at).some((one) => !there(one))) { edge++; if (far[at]! < (LOST + SEEN) / 2) lost++; }
  if (!edge || lost / edge < ENOUGH) return 'kept';
  // From outside in, through all that can be seen: what is not reached is inside of something that was lost.
  while (way.length) for (const one of beside(way.pop()!)) if (!open[one] && far[one]! >= SEEN) { open[one] = 1; way.push(one); }
  for (let at = 0; at < many; at++) {
    const from = at * PIXEL, own = share(far[at]!, LOST, SEEN), inside = !open[at] && far[at]! > SEEN;
    const kept = inside && far[at]! < BETWEEN ? 1 : inside ? 0 : own;
    for (let part = 0; part < THERE; part++) pixels[from + part] = pixels[from + part]! * kept + ink[part]! * FULL * (1 - kept);
    if (inside && far[at]! >= BETWEEN) pixels[from + THERE] = pixels[from + THERE]! * (1 - share(far[at]!, BETWEEN, 2 * BETWEEN));
  }
  return 'changed';
}
