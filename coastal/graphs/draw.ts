// Shapes and numbers. Nothing in here is a look.
export type Point = [number, number];
export type Rect = { x: number; y: number; w: number; h: number };
export const clamp = (n: number, from = 0, to = 1) => Math.min(to, Math.max(from, n));
export const sum = (all: number[]) => all.reduce((a, b) => a + b, 0);
export const range = (many: number) => Array.from({ length: many }, (_, i) => i);
const f = (n: number) => n.toFixed(1);
/** The same numbers every time. */
export const dice = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
/** Smooth through every point, and flat at each of them, so a peak is as high as it says. */
export const smooth = (all: Point[]) => all.map(([x, y], i) => { if (!i) return `${f(x)} ${f(y)}`; const [px, py] = all[i - 1]!, m = (px + x) / 2; return `C${f(m)} ${f(py)} ${f(m)} ${f(y)} ${f(x)} ${f(y)}`; }).join('');
export const polar = (x: number, y: number, r: number, turn: number): Point => { const a = (turn - 0.25) * 2 * Math.PI; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; };
/** A piece of a ring. Turns are counted from the top, 1 is all the way round. */
export function sector(x: number, y: number, inner: number, outer: number, from: number, to: number) {
  const end = Math.min(to, from + 0.9999), big = end - from > 0.5 ? 1 : 0, [ax, ay] = polar(x, y, outer, from), [bx, by] = polar(x, y, outer, end), [cx, cy] = polar(x, y, inner, end), [dx, dy] = polar(x, y, inner, from);
  return `M${f(ax)} ${f(ay)}A${f(outer)} ${f(outer)} 0 ${big} 1 ${f(bx)} ${f(by)}L${f(cx)} ${f(cy)}A${f(inner)} ${f(inner)} 0 ${big} 0 ${f(dx)} ${f(dy)}Z`;
}
/** Round by name: its ends are half circles. */
export const pill = (x: number, y: number, w: number, h: number) => { const c = Math.min(w, h) / 2; return `M${f(x + c)} ${f(y)}h${f(w - 2 * c)}a${f(c)} ${f(c)} 0 0 1 ${f(c)} ${f(c)}v${f(h - 2 * c)}a${f(c)} ${f(c)} 0 0 1 ${f(-c)} ${f(c)}h${f(2 * c - w)}a${f(c)} ${f(c)} 0 0 1 ${f(-c)} ${f(-c)}v${f(2 * c - h)}a${f(c)} ${f(c)} 0 0 1 ${f(c)} ${f(-c)}Z`; };
export const circle = (x: number, y: number, r: number) => pill(x - r, y - r, 2 * r, 2 * r);
/** The one corner, the same curve as in `tokens/corners.css`: from the end of one side to the start of the next, as steps away from where the two would meet. */
function curveOf(side: number, corner: number) {
  const ease = clamp(side / (2 * corner) - 1, 0, 0.8125), power = Math.log(2) / -Math.log(1 - 0.292893 / (1 + ease)), far = corner * (1 + ease);
  return range(17).map((i): Point => { const u = (i / 16) * (Math.PI / 2); return [far * (1 - Math.pow(Math.sin(u), 2 / power)), far * (1 - Math.pow(Math.cos(u), 2 / power))]; });
}
/** A box with the kit's corners. `open`: its foot goes straight on into something. */
export function boxed(x: number, y: number, w: number, h: number, corner: number, open = false) {
  const c = Math.min(corner, w / 2, h / 2);
  if (c <= 0) return `M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}Z`;
  const on = curveOf(Math.min(w, h), c), back = [...on].reverse();
  const points: Point[] = [...back.map(([a, b]): Point => [x + a, y + b]), ...on.map(([a, b]): Point => [x + w - a, y + b]), ...(open ? [[x + w, y + h], [x, y + h]] as Point[] : [...back.map(([a, b]): Point => [x + w - a, y + h - b]), ...on.map(([a, b]): Point => [x + a, y + h - b])])];
  return `M${points.map(([px, py]) => `${f(px)} ${f(py)}`).join('L')}Z`;
}
/** Corners rounded off by `r`, however sharp they are. */
export function eased(all: Point[], r: number) {
  return `${all.map(([x, y], i) => {
    const [px, py] = all[(i + all.length - 1) % all.length]!, [nx, ny] = all[(i + 1) % all.length]!, a = Math.hypot(px - x, py - y), b = Math.hypot(nx - x, ny - y), p = Math.min(r, a / 2) / a, n = Math.min(r, b / 2) / b;
    return `${i ? 'L' : 'M'}${f(x + (px - x) * p)} ${f(y + (py - y) * p)}Q${f(x)} ${f(y)} ${f(x + (nx - x) * n)} ${f(y + (ny - y) * n)}`;
  }).join('')}Z`;
}
/** What the others are when this one is pointed at. */
export const aside = (at: number | undefined, i: number) => at !== undefined && at !== i;
/** As many side by side as makes each nearest to this shape. */
export function acrossOf(many: number, w: number, h: number, shape: number) {
  let best = 1, off = Infinity;
  for (let across = 1; across <= many; across++) { const own = Math.abs(Math.log(w / across / (h / Math.ceil(many / across)) / shape)); if (own < off) { off = own; best = across; } }
  return best;
}
/** About how wide this many letters are, as a share of how high they are written. */
export const LETTER = 0.6;

/** The outline of the mountain: it climbs to each top, the last one the highest, with a dip after each. From 0 to 1 both ways. */
export function ridgeOf(tops: number[], whole: number): Point[] {
  const all: Point[] = [[0, 0.06]];
  tops.forEach((top, i) => {
    const before = tops[i - 1] ?? 0, high = tops.length === 1 ? 1 : 0.62 + 0.38 * (i / (tops.length - 1)), last = all.at(-1)![1];
    if (!i) all.push([(top * 0.27) / whole, 0.24], [(top * 0.47) / whole, 0.2]); else all.push([(before + (top - before) * 0.4) / whole, last - 0.1]);
    all.push([top / whole, high]);
  });
  all.push([1, 0.86]);
  return all;
}
/** How high a `smooth` line through these is at `x`. */
export function heightAt(all: Point[], x: number) {
  const i = Math.max(1, all.findIndex(([to]) => to >= x)), [ax, ay] = all[i - 1]!, [bx, by] = all[i] ?? all.at(-1)!, t = clamp((x - ax) / (bx - ax || 1));
  let from = 0, to = 1;
  for (let n = 0; n < 24; n++) { const u = (from + to) / 2, at = 1.5 * u * (1 - u) + u ** 3; if (at < t) from = u; else to = u; }
  const u = (from + to) / 2;
  return ay + (by - ay) * (3 * u * u - 2 * u ** 3);
}
