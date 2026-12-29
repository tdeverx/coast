// A window cut into panes, one for each thing it is about, like a rose window: they stand in a spiral and share the room.
export type Point = [number, number];
const cut = (shape: Point[], a: Point, b: Point): Point[] => {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, nx = b[0] - a[0], ny = b[1] - a[1], side = ([x, y]: Point) => (x - mx) * nx + (y - my) * ny, out: Point[] = [];
  shape.forEach((p, i) => {
    const q = shape[(i + 1) % shape.length]!, s = side(p), t = side(q);
    if (s <= 0) out.push(p);
    if (s < 0 !== t < 0) { const k = s / (s - t); out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); }
  });
  return out;
};
const round = (many: number, r: number, from = 0): Point[] => Array.from({ length: many }, (_, i) => { const a = ((i + from) / many) * 2 * Math.PI; return [50 + r * Math.sin(a), 50 - r * Math.cos(a)]; });
/** Every one bulges outward, so a pane never falls apart. */
export const windows: Record<string, Point[]> = {
  round: round(72, 47), eight: round(8, 49, 0.5), six: round(6, 49), diamond: round(4, 50),
  arch: [...Array.from({ length: 31 }, (_, i): Point => { const a = Math.PI * (1 - i / 30); return [50 + 36 * Math.cos(a), 39 - 36 * Math.sin(a)]; }), [86, 97], [14, 97]],
  shield: [...Array.from({ length: 25 }, (_, i): Point => { const t = i / 24, a = Math.PI * t; return [50 + 40 * Math.cos(a), 52 + 45 * Math.sin(a) ** 0.9]; }), [10, 6], [90, 6]],
};
export const panes = (shape: Point[], many: number) => {
  const cy = shape.reduce((sum, [, y]) => sum + y, 0) / shape.length;
  const seeds = Array.from({ length: many }, (_, i): Point => { const r = 45 * Math.sqrt((i + 0.35) / many), a = i * 2.39996; return [50 + r * Math.cos(a) * 0.95, (cy + 50) / 2 + r * Math.sin(a)]; });
  return seeds.map((seed) => seeds.reduce((left, other) => (other === seed ? left : cut(left, seed, other)), shape));
};
