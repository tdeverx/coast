// Turns a universe into land. Every continuity is an island, every title a town on it, and longitude is time.
// Land is a field: each town raises the ground around it. The part you have seen is a second field inside the first.
import type { Title, Universe } from '../verse.svelte';
export type Town = { t: Title; x: number; y: number; r: number; lit: number };
export type Isle = { id: string; name: string; towns: Town[]; x: number; y: number; w: number };
export type Loop = [number, number][];
const CELL = 11, hash = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const noise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, s = f * f * (3 - 2 * f), t = g * g * (3 - 2 * g), h = (a: number, b: number) => hash(a * 57 + b * 131); return (h(i, j) * (1 - s) + h(i + 1, j) * s) * (1 - t) + (h(i, j + 1) * (1 - s) + h(i + 1, j + 1) * s) * t; };
export const rough = (x: number, y: number) => noise(x / 60, y / 60) * .55 + noise(x / 26, y / 26) * .3 + noise(x / 11, y / 11) * .15 - .5;

export function build(u: Universe, lit: (t: Title) => boolean) {
  const byStory = u.id === 'star-wars', order = byStory ? [...u.titles].sort((a, b) => a.story - b.story) : u.titles, N = order.length, year = (t: Title) => +t.out.slice(0, 4) + +t.out.slice(5, 7) / 12, y0 = year(order[0]), y1 = year(order[N - 1]);
  const X = (t: Title) => { const rank = order.indexOf(t) / (N - 1), line = byStory ? rank : (year(t) - y0) / (y1 - y0); return (rank * .8 + line * .2) * N * 46; };
  const isles: Isle[] = u.strands.map(s => { const list = order.filter(t => t.strand === s.id); return { id: s.id, name: s.name, towns: list.map(t => ({ t, x: X(t), y: 0, r: { essential: 74, recommended: 66, optional: 56, skippable: 48 }[t.weight], lit: lit(t) ? 1 : 0 })), x: 0, y: 0, w: 0 }; });
  const taken: { lane: number; a: number; b: number }[] = [], lanes = [0, -1, 1, -2, 2, -3, 3];
  for (const [n, s] of [...isles].sort((a, b) => b.towns.length - a.towns.length).entries()) {
    const a = s.towns[0].x - 150, b = s.towns[s.towns.length - 1].x + 150, lane = lanes.find(l => !taken.some(o => o.lane === l && a < o.b && b > o.a)) ?? 4; taken.push({ lane, a, b });
    const big = s.towns.length > 30, amp = big ? 205 : 70, mid = lane * 430; s.towns.forEach((o, i) => { o.y = mid + Math.sin(i * (big ? 1.27 : 2.2) + n) * amp * (.65 + hash(i + n * 40) * .5) + Math.sin(o.x / 420 + n * 2) * 50; });
    for (let k = 0; k < 60; k++) for (const p of s.towns) for (const q of s.towns) { if (p === q) continue; const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1, need = 84; if (d < need) { const m = (need - d) / d * .25; p.x -= dx * m * .5; q.x += dx * m * .5; p.y -= dy * m; q.y += dy * m; } }
    s.x = (s.towns[0].x + s.towns[s.towns.length - 1].x) / 2; s.w = b - a; s.y = s.towns.reduce((m, o) => m + o.y, 0) / s.towns.length;
  }
  const towns = isles.flatMap(s => s.towns), box = { x: Math.min(...towns.map(o => o.x)) - 300, y: Math.min(...towns.map(o => o.y)) - 260, X: Math.max(...towns.map(o => o.x)) + 300, Y: Math.max(...towns.map(o => o.y)) + 260 };
  return { isles, towns, box, order, byStory };
}
export type Chart = ReturnType<typeof build>;

export function field(c: Chart, seen: boolean) {
  const w = Math.ceil((c.box.X - c.box.x) / CELL), h = Math.ceil((c.box.Y - c.box.y) / CELL), f = new Float32Array(w * h);
  for (const o of c.towns) { const a = seen ? o.lit : 1; if (a <= 0) continue; const R = o.r * (seen ? .55 + .45 * a : 1), reach = R * 3, i0 = Math.max(1, Math.floor((o.x - reach - c.box.x) / CELL)), i1 = Math.min(w - 2, Math.ceil((o.x + reach - c.box.x) / CELL)), j0 = Math.max(1, Math.floor((o.y - reach - c.box.y) / CELL)), j1 = Math.min(h - 2, Math.ceil((o.y + reach - c.box.y) / CELL)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = c.box.x + i * CELL - o.x, y = c.box.y + j * CELL - o.y; f[j * w + i] += a * Math.exp(-(x * x + y * y) / (2 * R * R * .5)); } }
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i; if (f[k] > .02) f[k] = Math.max(0, f[k] + rough(c.box.x + i * CELL, c.box.y + j * CELL) * Math.min(.62, f[k] * 1.4)); }
  return { f, w, h };
}
/** The line where the field crosses a height, as closed loops. */
export function outline(c: Chart, g: ReturnType<typeof field>, at: number): Loop[] {
  const { f, w, h } = g, next = new Map<number, number>(), spot = new Map<number, [number, number]>();
  const H = (i: number, j: number) => { const k = (j * w + i) * 2; if (!spot.has(k)) { const a = f[j * w + i], b = f[j * w + i + 1]; spot.set(k, [c.box.x + (i + (at - a) / (b - a)) * CELL, c.box.y + j * CELL]); } return k; };
  const V = (i: number, j: number) => { const k = (j * w + i) * 2 + 1; if (!spot.has(k)) { const a = f[j * w + i], b = f[(j + 1) * w + i]; spot.set(k, [c.box.x + i * CELL, c.box.y + (j + (at - a) / (b - a)) * CELL]); } return k; };
  for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) {
    const m = (f[j * w + i] > at ? 8 : 0) | (f[j * w + i + 1] > at ? 4 : 0) | (f[(j + 1) * w + i + 1] > at ? 2 : 0) | (f[(j + 1) * w + i] > at ? 1 : 0); if (!m || m === 15) continue;
    const T = () => H(i, j), B = () => H(i, j + 1), L = () => V(i, j), R = () => V(i + 1, j), go = (a: number, b: number) => next.set(a, b);
    // Land always on the same side, so loops chain.
    if (m === 1) go(L(), B()); else if (m === 2) go(B(), R()); else if (m === 3) go(L(), R()); else if (m === 4) go(R(), T()); else if (m === 5) { go(L(), T()); go(R(), B()); } else if (m === 6) go(B(), T()); else if (m === 7) go(L(), T()); else if (m === 8) go(T(), L()); else if (m === 9) go(T(), B()); else if (m === 10) { go(T(), R()); go(B(), L()); } else if (m === 11) go(T(), R()); else if (m === 12) go(R(), L()); else if (m === 13) go(R(), B()); else if (m === 14) go(B(), L());
  }
  const loops: Loop[] = []; while (next.size) { const s = next.keys().next().value!, loop: Loop = []; let k: number | undefined = s; while (k !== undefined && next.has(k)) { loop.push(spot.get(k)!); const n: number = next.get(k)!; next.delete(k); k = n; } if (loop.length > 5) loops.push(loop); }
  return loops;
}
export function pathOf(loops: Loop[]) { const p = new Path2D(); for (const l of loops) { const n = l.length, m = (a: [number, number], b: [number, number]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const, s = m(l[n - 1], l[0]); p.moveTo(s[0], s[1]); for (let i = 0; i < n; i++) { const e = m(l[i], l[(i + 1) % n]); p.quadraticCurveTo(l[i][0], l[i][1], e[0], e[1]); } p.closePath(); } return p; }
