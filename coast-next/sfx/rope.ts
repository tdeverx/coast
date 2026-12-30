import type { EffectInk } from '../../coastal';

/** A string that hangs between two points, with bulbs on it. It swings in the wind, and when something goes past. */
export class Rope {
  points: { x: number; y: number; px: number; py: number }[] = [];
  bulbs: { at: number; ink: number; beat: number }[] = [];
  #ax = 0; #ay = 0; #length = 0; #left = 0;
  constructor(ax: number, ay: number, bx: number, by: number, sag: number, public gap: number, shift = 0) {
    const many = Math.max(6, Math.round(Math.hypot(bx - ax, by - ay) / 13));
    for (let i = 0; i <= many; i++) { const t = i / many, x = ax + (bx - ax) * t, y = ay + (by - ay) * t + sag * 4 * t * (1 - t); this.points.push({ x, y, px: x, py: y }); }
    this.#ax = ax; this.#ay = ay;
    let all = 0;
    for (let i = 1; i <= many; i++) all += Math.hypot(this.points[i]!.x - this.points[i - 1]!.x, this.points[i]!.y - this.points[i - 1]!.y);
    this.#length = all / many;
    const bulbs = Math.max(2, Math.round(all / gap));
    for (let i = 0; i < bulbs; i++) this.bulbs.push({ at: ((i + 0.5) / bulbs) * many, ink: i + shift, beat: Math.random() * 6.28 });
  }
  step(dt: number, ax: number, ay: number, bx: number, by: number, wind: number, seconds: number) {
    const { points } = this, last = points.length - 1, dx = ax - this.#ax, dy = ay - this.#ay;
    this.#ax = ax; this.#ay = ay;
    // The page takes them along when it scrolls, and they lag behind only a little.
    const held = Math.abs(dx) + Math.abs(dy) > 200 ? 1 : 0.94;
    for (const p of points) { p.x += dx * held; p.px += dx * held; p.y += dy * held; p.py += dy * held; }
    this.#left = Math.min(0.05, this.#left + dt);
    const t = 1 / 120;
    while (this.#left >= t) {
      this.#left -= t;
      for (let i = 1; i < last; i++) {
        const p = points[i]!, vx = (p.x - p.px) * 0.992, vy = (p.y - p.py) * 0.992, blow = wind * (0.7 + 0.5 * Math.sin(seconds * 1.7 + p.x * 0.012));
        p.px = p.x; p.py = p.y; p.x += vx + blow * t * t * 3; p.y += vy + 900 * t * t;
      }
      for (let round = 0; round < 10; round++) {
        Object.assign(points[0]!, { x: ax, y: ay }); Object.assign(points[last]!, { x: bx, y: by });
        for (let i = 0; i < last; i++) {
          const a = points[i]!, b = points[i + 1]!, x = b.x - a.x, y = b.y - a.y, far = Math.hypot(x, y) || 1, off = ((far - this.#length) / far) * 0.5;
          a.x += x * off; a.y += y * off; b.x -= x * off; b.y -= y * off;
        }
      }
      Object.assign(points[0]!, { x: ax, y: ay }); Object.assign(points[last]!, { x: bx, y: by });
    }
  }
  push(x: number, y: number, vx: number, vy: number) {
    for (const p of this.points) { const far = Math.hypot(p.x - x, p.y - y) / 54; if (far < 1) { p.px -= vx * 0.0032 * (1 - far); p.py -= vy * 0.0032 * (1 - far); } }
  }
  /** Where a bulb is, and which way the string goes there. */
  place(at: number) { const i = Math.min(this.points.length - 2, Math.floor(at)), a = this.points[i]!, b = this.points[i + 1]!, t = at - i; return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, turn: Math.atan2(b.y - a.y, b.x - a.x) }; }
}
export type InkCss = Record<EffectInk, readonly [number, number, number]>;
