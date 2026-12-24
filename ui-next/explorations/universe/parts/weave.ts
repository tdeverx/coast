// The strands as lines. A line keeps to its own lane, leaves it to meet a title it crosses into, and comes back.
import type { Title, Universe } from '../verse.svelte';
export type Dot = { x: number; y: number };
export function weave(u: Universe, order: Title[], at: (t: Title) => Dot, lane: (i: number) => number, bend = 110) {
  return u.strands.map((s, i) => {
    const stops = order.filter(t => t.strand === s.id || i && t.touches.includes(s.id)); if (!stops.length) return { s, d: '', from: 0, to: 0 };
    const own = lane(i); let d = '', tail = '', px = 0, py = 0;
    stops.forEach((t, n) => {
      const p = at(t), home = t.strand === s.id, k = home ? 0 : (t.touches.indexOf(s.id) - (t.touches.length - 1) / 2) * 5, x = p.x, y = home ? own : p.y + k;
      if (!n) { d = `M${home ? x : x - bend * 1.4} ${own}`; px = home ? x : x - bend * 1.4; py = own; if (home) return; }
      const gap = x - px, b = Math.min(bend, gap * .5);
      if (py !== own) { d += `C${px + b * .5} ${py} ${px + b * .5} ${own} ${px + b} ${own}`; px += b; }
      if (y !== own) d += `L${Math.max(px, x - b)} ${own}C${x - b * .5} ${own} ${x - b * .5} ${y} ${x} ${y}`; else d += `L${x} ${y}`;
      px = x; py = y;
    });
    // The first strand is the spine and never bends: what crosses into it drops a line to it.
    if (!i) for (const t of order) if (t.touches.includes(s.id)) { const p = at(t); tail += `M${p.x} ${p.y}L${p.x} ${own}`; }
    return { s, d: d + tail, from: at(stops[0]).x, to: px };
  });
}
