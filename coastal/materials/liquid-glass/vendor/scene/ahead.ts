/**
 * Coast, an experiment: a finger moves the page before any script hears of it, so glass that stands still over the page
 * shows it a picture late. With this on, the page is drawn for such glass where its speed says it will be when the picture shows.
 */
export const ahead = { on: false };

/** How far ahead, in ms: one picture at sixty a second. */
const LEAD = 1000 / 60;
/** No further than this, however fast. */
const MOST = 96;
/** After this long without a move there is no speed to go by. */
const STALE = 120;

/** Follows the page's place and says how far it will have gone by the next picture. */
export function createAhead() {
  let at = 0, x = 0, y = 0, vx = 0, vy = 0, moved = -Infinity, known = false;
  const clamp = (value: number) => Math.max(-MOST, Math.min(MOST, value));
  return {
    read(now: number, left: number, top: number): [number, number] {
      const dt = now - at;
      if (!known) { known = true; at = now; x = left; y = top; return [0, 0]; }
      // Two readings in one picture say nothing about speed.
      if (dt >= 4) {
        const dx = left - x, dy = top - y;
        if (dx || dy) {
          // A first move after a rest has no speed yet: it would be a guess from a standstill.
          const fresh = now - moved > STALE;
          vx = fresh ? 0 : dx / dt; vy = fresh ? 0 : dy / dt;
          moved = now;
        } else if (now - moved > 2 * LEAD) vx = vy = 0;
        at = now; x = left; y = top;
      }
      if (!ahead.on || now - moved > STALE) return [0, 0];
      return [clamp(Math.round(vx * LEAD)), clamp(Math.round(vy * LEAD))];
    },
  };
}
