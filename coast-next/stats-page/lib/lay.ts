import type { Rect } from '../../item-stats/lib/draw';

/** Boxes that fill a whole, each as large as its number, and as near to square as they go. The numbers come the largest first. */
export function tiled(all: number[], whole: Rect): Rect[] {
  const sum = all.reduce((a, b) => a + b, 0), by = (whole.w * whole.h) / (sum || 1), sizes = all.map((n) => n * by), done: Rect[] = [];
  let { x, y, w, h } = whole, at = 0;
  while (at < sizes.length) {
    const side = Math.min(w, h), worst = (to: number) => { const row = sizes.slice(at, to), s = row.reduce((a, b) => a + b, 0); return Math.max((side * side * row[0]!) / (s * s), (s * s) / (side * side * row.at(-1)!)); };
    let to = at + 1;
    while (to < sizes.length && worst(to + 1) <= worst(to)) to++;
    const row = sizes.slice(at, to), s = row.reduce((a, b) => a + b, 0), deep = s / side;
    let along = 0;
    for (const n of row) { const long = n / deep; done.push(w >= h ? { x, y: y + along, w: deep, h: long } : { x: x + along, y, w: long, h: deep }); along += long; }
    if (w >= h) { x += deep; w -= deep; } else { y += deep; h -= deep; }
    at = to;
  }
  return done;
}
