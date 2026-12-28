// Where the songs lie on a `Vinyl`, and how its arm hangs. All in parts of a record 200 wide, so a hundred from its middle to its edge.
/** by hand: where the first song begins, where the last one ends, and the clear line between two */
const EDGE = 95, END = 36, GAP = 1.2;
/** by hand: where the arm hangs and how long it is, as in the CSS of the piece */
const HANGS = { x: 190, y: 12 }, LONG = 112;

export type Ring = { out: number; in: number };
/** From the outside in, each as wide as it is long. */
export function ringsOf(lengths: number[]): Ring[] {
  const all = lengths.reduce((sum, length) => sum + length, 0), room = EDGE - END - GAP * (lengths.length - 1);
  let from = EDGE;
  return lengths.map((length) => { const ring = { out: from, in: from - (length / all) * room }; from = ring.in - GAP; return ring; });
}
/** Which one lies this far from the middle. In the clear line between two it is the one outside. */
export function ringAt(rings: Ring[], far: number): number | undefined {
  const at = rings.findIndex((ring) => far <= ring.out && far >= ring.in - GAP);
  return at < 0 ? undefined : at;
}
/** How far the arm is turned from hanging straight down, in degrees, so its end lies this far from the middle. Without it, it lies beside the record. */
export function armOf(far = 104): number { // by hand: a little past its edge, which is at 100
  const x = 100 - HANGS.x, y = 100 - HANGS.y, away = Math.hypot(x, y);
  const between = Math.acos(Math.min(1, Math.max(-1, (away ** 2 + LONG ** 2 - far ** 2) / (2 * away * LONG))));
  // Straight down is nothing, and to the left is on.
  return ((Math.atan2(-x, y) - between) * 180) / Math.PI; // by hand: from a circle to degrees
}
