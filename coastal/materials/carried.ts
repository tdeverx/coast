import type { Rect } from './liquid-glass/vendor';

/**
 * How what stands in a body goes along with it. A body that gives is drawn larger than its box or pulled to a side, and what it says has to follow.
 * Glass of its own draws its words itself, and takes them along. Any other body, one that is no glass or one its group draws, knows of no words.
 * Then the words are carried here. So whoever draws the body, they stand in it the same.
 */
type Way = { x: number; y: number; across: number; down: number };
type Body = { /** The surface that draws it: 0 for no glass, below 0 for a member of a group. */ id: number };
const ways = new WeakMap<HTMLElement, Way>();

/** `body` is where it is drawn now, in px of the `own` box it was laid out in. `words` lies in that at `spot`. */
export function carries(words: HTMLElement, by: Body, body: Rect, own: Rect, spot: { x: number; y: number }) {
  const still = by.id > 0 || !own.width || !own.height || (body.x === 0 && body.y === 0 && body.width === own.width && body.height === own.height);
  if (still) {
    if (!ways.delete(words)) return;
    words.style.removeProperty('transform');
    words.style.removeProperty('transform-origin');
    return;
  }
  const way = { x: body.x, y: body.y, across: body.width / own.width, down: body.height / own.height };
  ways.set(words, way);
  words.style.transformOrigin = `${-spot.x}px ${-spot.y}px`;
  words.style.transform = `translate(${way.x.toFixed(2)}px, ${way.y.toFixed(2)}px) scale(${way.across.toFixed(4)}, ${way.down.toFixed(4)})`;
}

/** Where something in the words is laid out, from where it is seen in the body, so what is measured never counts the way twice. */
export function laid(words: HTMLElement | undefined, seen: Rect): Rect {
  const way = words && ways.get(words);
  return way ? { x: (seen.x - way.x) / way.across, y: (seen.y - way.y) / way.down, width: seen.width / way.across, height: seen.height / way.down } : seen;
}
