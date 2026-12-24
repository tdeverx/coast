/**
 * How much room the canvas of a surface has around it on iOS.
 *
 * What a phone spends on a frame of glass goes by the pixels of its canvases, drawn on or not. A
 * finger can pull a button 70 px out of its place and a tab bar's lens 125 px past its end, and a
 * canvas with room for that is several times the glass that lies still in it: with it, a page that
 * scrolls under a few buttons and a bar misses a refresh every other frame.
 *
 * So at rest a canvas has room for a press and no more. The frame in which the glass outgrows it
 * is drawn with full room, and some time after everything has come back it gets small again.
 */

import { lensReach, shapesOverhang } from "../../core/backdrop";
import type { Shape } from "../../protocol";

export const room = {
  /** Room at rest, px: a press grows a control by 9 and an easy pull takes it 7 further. */
  restPx: 30,
  /** What a lens that lifts in place has beside its ring of shadow, px. */
  lensPx: { x: 18, y: 12 },
  /** Not worth changing size for less than this per side, px. */
  worthPx: 16,
  /** Back to the small one this long after the glass last needed more, ms. */
  holdMs: 1000,
} as const;

export interface Room {
  readonly x: number;
  readonly y: number;
}

export function restingRoom(lensHeight: number): Room {
  if (lensHeight <= 0) return { x: room.restPx, y: room.restPx };
  const ring = lensReach({ role: "lens", rect: { width: lensHeight, height: lensHeight } });
  return { x: Math.ceil(ring) + room.lensPx.x, y: Math.ceil(ring) + room.lensPx.y };
}

export interface RoomWatch {
  /**
   * Whether the surface needs its full room at `now`, for `shapes` whose bodies cast `shadow` px
   * around them on the same canvas.
   */
  wants(
    shapes: readonly Shape[],
    size: { readonly width: number; readonly height: number },
    shadow: number,
    rest: Room,
    now: number,
  ): boolean;
  /** Until when it is known to need it. */
  readonly until: number;
}

export function createRoomWatch(): RoomWatch {
  let seen: readonly Shape[] | null = null;
  let over: Room = { x: 0, y: 0 };
  let until = -Infinity;
  return {
    get until() {
      return until;
    },
    wants(shapes, size, shadow, rest, now) {
      if (shapes !== seen) over = shapesOverhang(shapes, size);
      seen = shapes;
      if (over.x + shadow > rest.x || over.y + shadow > rest.y) until = now + room.holdMs;
      return now < until;
    },
  };
}
