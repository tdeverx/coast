import type { Rect, Turn } from "../protocol";

/**
 * Coast: what a page turns. A browser only tells the upright box round something turned, so everything here goes between
 * that box and the thing itself: its own size, standing straight round the same middle, and how far it is turned.
 */

/** Below this, a turn moves no corner by a pixel on any screen. */
const LEAST = 1e-5;

/** How far an element's own CSS turns it, in radians. Anything that also leans, flips or has depth counts as not turned. */
export function turnOf(transform: string, rotate: string): number {
  let angle = 0;
  const flat = /^matrix(3d)?\((.+)\)$/.exec(transform);
  if (flat) {
    const m = flat[2]!.split(",").map(Number);
    const deep = !!flat[1];
    const [a, b, c, d] = (deep ? [m[0], m[1], m[4], m[5]] : m) as [number, number, number, number];
    const size = Math.hypot(a, b);
    if (deep && [2, 3, 6, 7, 8, 9, 11].some((at) => Math.abs(m[at] ?? 0) > LEAST)) return 0;
    if (!(size > 0) || Math.abs(a - d) > size * 1e-3 || Math.abs(b + c) > size * 1e-3) return 0;
    angle = Math.atan2(b, a);
  }
  const own = /^(?:z )?(-?[\d.]+(?:e-?\d+)?)deg$/.exec(rotate);
  if (own) angle += (Number(own[1]) * Math.PI) / 180;
  return Math.abs(Math.sin(angle)) < LEAST && Math.cos(angle) > 0 ? 0 : angle;
}

/** A place on the page, as it would be before `turn`. */
export function unturned(x: number, y: number, turn: Turn): [x: number, y: number] {
  const cos = Math.cos(turn.angle), sin = Math.sin(turn.angle), dx = x - turn.x, dy = y - turn.y;
  return [turn.x + cos * dx + sin * dy, turn.y - sin * dx + cos * dy];
}

/**
 * The thing itself, from the upright box round it: where it stands before `turn`. Near an eighth of a turn that box is the
 * same for every shape, so there `height` says how high it is.
 */
export function upright(box: Rect, turn: Turn, height: () => number): Rect {
  const cos = Math.abs(Math.cos(turn.angle)), sin = Math.abs(Math.sin(turn.angle)), apart = cos * cos - sin * sin;
  let wide: number, high: number;
  if (Math.abs(apart) > 0.2) {
    wide = (box.width * cos - box.height * sin) / apart;
    high = (box.height * cos - box.width * sin) / apart;
  } else {
    high = height();
    wide = (box.width - high * sin) / cos;
  }
  wide = Math.max(0, wide); high = Math.max(0, high);
  const [x, y] = unturned(box.x + box.width / 2, box.y + box.height / 2, turn);
  return { x: x - wide / 2, y: y - high / 2, width: wide, height: high };
}

/** The upright box round something that stands at `rect` before `turn`. */
export function around(rect: Rect, turn: Turn | undefined): Rect {
  if (!turn) return rect;
  const cos = Math.cos(turn.angle), sin = Math.sin(turn.angle);
  const dx = rect.x + rect.width / 2 - turn.x, dy = rect.y + rect.height / 2 - turn.y;
  const width = Math.abs(cos) * rect.width + Math.abs(sin) * rect.height;
  const height = Math.abs(sin) * rect.width + Math.abs(cos) * rect.height;
  return { x: turn.x + cos * dx - sin * dy - width / 2, y: turn.y + sin * dx + cos * dy - height / 2, width, height };
}

export const sameTurn = (a: Turn | undefined, b: Turn | undefined): boolean =>
  a === b || (!!a && !!b && Math.abs(a.angle - b.angle) < 1e-6 && Math.abs(a.x - b.x) < 1e-3 && Math.abs(a.y - b.y) < 1e-3);
