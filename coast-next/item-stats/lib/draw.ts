// Shapes and numbers. Nothing in here is a look.
export type Point = [number, number];
export type Rect = { x: number; y: number; w: number; h: number };
export const clamp = (n: number, from = 0, to = 1) => Math.min(to, Math.max(from, n));
export const sum = (all: number[]) => all.reduce((a, b) => a + b, 0);
export const range = (many: number) => Array.from({ length: many }, (_, i) => i);
const f = (n: number) => n.toFixed(1);
/** The same numbers every time. */
export const dice = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
export const polygon = (all: Point[]) => `M${all.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`;
/** Smooth through every point, and flat at each of them, so a peak is as high as it says. */
export const smooth = (all: Point[]) => all.map(([x, y], i) => { if (!i) return `${f(x)} ${f(y)}`; const [px, py] = all[i - 1]!, m = (px + x) / 2; return `C${f(m)} ${f(py)} ${f(m)} ${f(y)} ${f(x)} ${f(y)}`; }).join('');
/** The same, down the page. */
export const smoothDown = (all: Point[]) => all.map(([x, y], i) => { if (!i) return `${f(x)} ${f(y)}`; const [px, py] = all[i - 1]!, m = (py + y) / 2; return `C${f(px)} ${f(m)} ${f(x)} ${f(m)} ${f(x)} ${f(y)}`; }).join('');
export const polar = (x: number, y: number, r: number, turn: number): Point => { const a = (turn - 0.25) * 2 * Math.PI; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; };
/** A piece of a ring. Turns are counted from the top, 1 is all the way round. */
export function sector(x: number, y: number, inner: number, outer: number, from: number, to: number) {
  const end = Math.min(to, from + 0.9999), big = end - from > 0.5 ? 1 : 0, [ax, ay] = polar(x, y, outer, from), [bx, by] = polar(x, y, outer, end), [cx, cy] = polar(x, y, inner, end), [dx, dy] = polar(x, y, inner, from);
  return `M${f(ax)} ${f(ay)}A${f(outer)} ${f(outer)} 0 ${big} 1 ${f(bx)} ${f(by)}L${f(cx)} ${f(cy)}A${f(inner)} ${f(inner)} 0 ${big} 0 ${f(dx)} ${f(dy)}Z`;
}
export const round = (x: number, y: number, w: number, h: number, r = Math.min(w, h) / 2) => { const c = Math.max(0, Math.min(r, w / 2, h / 2)); return `M${f(x + c)} ${f(y)}h${f(w - 2 * c)}a${f(c)} ${f(c)} 0 0 1 ${f(c)} ${f(c)}v${f(h - 2 * c)}a${f(c)} ${f(c)} 0 0 1 ${f(-c)} ${f(c)}h${f(2 * c - w)}a${f(c)} ${f(c)} 0 0 1 ${f(-c)} ${f(-c)}v${f(2 * c - h)}a${f(c)} ${f(c)} 0 0 1 ${f(c)} ${f(-c)}Z`; };
export const circle = (x: number, y: number, r: number) => round(x - r, y - r, 2 * r, 2 * r);
/** Corners rounded off by `r`, however sharp they are. */
export function eased(all: Point[], r: number) {
  return `${all.map(([x, y], i) => {
    const [px, py] = all[(i + all.length - 1) % all.length]!, [nx, ny] = all[(i + 1) % all.length]!, a = Math.hypot(px - x, py - y), b = Math.hypot(nx - x, ny - y), p = Math.min(r, a / 2) / a, n = Math.min(r, b / 2) / b;
    return `${i ? 'L' : 'M'}${f(x + (px - x) * p)} ${f(y + (py - y) * p)}Q${f(x)} ${f(y)} ${f(x + (nx - x) * n)} ${f(y + (ny - y) * n)}`;
  }).join('')}Z`;
}
export const star = (x: number, y: number, r: number, points = 5, inner = 0.5) => range(points * 2).map((i) => polar(x, y, i % 2 ? r * inner : r, i / (points * 2)));
export const heart = (x: number, y: number, s: number) => `M${f(x)} ${f(y + s * 0.44)}C${f(x - s * 0.2)} ${f(y + s * 0.3)} ${f(x - s * 0.5)} ${f(y + s * 0.1)} ${f(x - s * 0.5)} ${f(y - s * 0.15)}C${f(x - s * 0.5)} ${f(y - s * 0.5)} ${f(x - s * 0.12)} ${f(y - s * 0.52)} ${f(x)} ${f(y - s * 0.24)}C${f(x + s * 0.12)} ${f(y - s * 0.52)} ${f(x + s * 0.5)} ${f(y - s * 0.5)} ${f(x + s * 0.5)} ${f(y - s * 0.15)}C${f(x + s * 0.5)} ${f(y + s * 0.1)} ${f(x + s * 0.2)} ${f(y + s * 0.3)} ${f(x)} ${f(y + s * 0.44)}Z`;
/** Circles as near to the middle as they fit, the first in the middle. `flat` makes the whole wider than high. */
export function packed(sizes: number[], gap: number, flat = 1) {
  const done: { x: number; y: number; r: number }[] = [];
  for (const r of sizes) {
    let best = { x: 0, y: 0, r, far: Infinity };
    if (!done.length) best.far = 0;
    else for (const one of done) for (const turn of range(72)) { const d = one.r + r + gap, a = (turn / 72) * 2 * Math.PI, x = one.x + Math.cos(a) * d, y = one.y + Math.sin(a) * d, far = Math.hypot(x * flat, y); if (far < best.far && done.every((o) => Math.hypot(o.x - x, o.y - y) >= o.r + r + gap - 0.5)) best = { x, y, r, far }; }
    done.push(best);
  }
  return done;
}
export const long = (minutes: number) => { const all = Math.round(minutes), h = Math.floor(all / 60), m = all % 60; return [h && `${h}h`, (m || !h) && `${m}m`].filter(Boolean).join(' '); };
export const clock = (hour: number) => { const all = Math.round((((hour % 24) + 24) % 24) * 60) % 1440; return `${String(Math.floor(all / 60)).padStart(2, '0')}:${String(all % 60).padStart(2, '0')}`; };
export const many = (n: number, one: string) => `${n.toLocaleString('en')} ${one}${n === 1 ? '' : 's'}`;
