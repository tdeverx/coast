import { BEHIND, hangs, outline, type Box, type Ledge, type Weather } from './weather';

/** What the drawing knows how to draw. `cap` is a stretch of snow, `body` and `strip` take away what is under them. */
export const shapes = { flake: 0, streak: 1, bead: 2, trail: 3, cap: 4, body: 5, strip: 6 } as const;
export const SPAN = 12;

/** Something in front of the weather: glass, or a strip of blur that is strongest towards `to`. It hides the weather, unless it `shows` it: the blur a side stands on has the weather fall in front of it. */
export type Cover = { box: Box; corner: number; layer: number; share: number; to?: 'top' | 'right' | 'bottom' | 'left'; shows?: boolean };

/** How much of the weather a strip of blur leaves out there, from 0 to 1. All of it well before anything stands on it. */
export function hides({ box, share, to }: Cover, x: number, y: number) {
  if (x < box.x || x > box.x + box.width || y < box.y || y > box.y + box.height) return 0;
  if (!to) return share;
  const along = to === 'left' || to === 'right' ? (x - box.x) / box.width : (y - box.y) / box.height;
  const at = Math.min(1, (to === 'right' || to === 'bottom' ? along : 1 - along) / 0.2);
  return share * at * at * (3 - 2 * at);
}

/** One picture: rows of numbers for the card, in the order they are painted, and where it changes from adding to taking away. */
export class Marks {
  data = new Float32Array(SPAN * 1024);
  count = 0;
  runs: { from: number; to: number; takes: boolean }[] = [];
  #add(takes: boolean, ...row: number[]) {
    if ((this.count + 1) * SPAN > this.data.length) { const more = new Float32Array(this.data.length * 2); more.set(this.data); this.data = more; }
    this.data.set(row, this.count * SPAN);
    const last = this.runs.at(-1);
    if (last && last.takes === takes) last.to = this.count + 1; else this.runs.push({ from: this.count, to: this.count + 1, takes });
    this.count++;
  }
  #sprite = (shape: number, x: number, y: number, wide: number, high: number, cos: number, sin: number, alpha: number, soft = 0) => this.#add(false, x, y, wide, high, cos, sin, soft, 0, shape, alpha, 0, 0);
  #cover = ({ box, corner, share, to }: Cover) => this.#add(true, box.x + box.width / 2, box.y + box.height / 2, box.width / 2, box.height / 2, Math.min(corner, box.width / 2, box.height / 2), to === 'left' ? 1 : to === 'right' ? 2 : to === 'top' ? 3 : 4, 0, 0, to ? shapes.strip : shapes.body, share, 0, 0);

  draw(weather: Weather, covers: Cover[], page: number) {
    this.count = 0; this.runs = [];
    const { here } = weather, ledges = [...weather.ledges.values()].filter(({ box, share }) => share && box.width && box.y < weather.height + 40 && box.y + box.height > -40 && box.x < weather.width && box.x + box.width > 0);
    // What is far away falls behind everything that stands on the page.
    this.#falling(weather, here, (depth) => depth <= BEHIND);
    for (const ledge of ledges) if (ledge.layer === page) this.#cover({ ...ledge, share: 1 });
    this.#falling(weather, here, (depth) => depth > BEHIND);
    // From the back to the front: a layer hides the weather under it, then shows its own. What lies on the page stands in the page, see `settled.ts`.
    const layers = [...new Set([page, ...covers.map(({ layer }) => layer), ...ledges.map(({ layer }) => layer)])].sort((a, b) => a - b);
    for (const layer of layers) {
      for (const cover of covers) if (cover.layer === layer && cover.share && !cover.shows) this.#cover(cover);
      for (const ledge of ledges) if (ledge.layer === layer && layer !== page) this.#lying(weather, ledge, here * ledge.share);
    }
  }

  #falling(weather: Weather, here: number, which: (depth: number) => boolean) {
    for (const flake of weather.flakes) {
      if (!which(flake.depth)) continue;
      const { depth, r } = flake, alpha = here * flake.here;
      if (flake.kind === 'rain') {
        const speed = Math.hypot(flake.vx, flake.vy), long = speed * (0.009 + 0.012 * depth);
        this.#sprite(shapes.streak, flake.x, flake.y - long / 2, Math.max(0.5, r), long / 2, flake.vy / speed, -flake.vx / speed, alpha * (0.16 + 0.36 * depth));
      } else this.#sprite(shapes.flake, flake.x, flake.y, r, r, 1, 0, alpha * (0.4 + 0.5 * Math.min(1, depth * 1.6)), depth > 0.8 && !flake.loose ? 1 : 0.35);
    }
    if (!which(1)) return;
    for (const { x, y, vx, vy, r, left } of weather.drops) {
      const speed = Math.hypot(vx, vy) || 1;
      this.#sprite(shapes.streak, x, y, r, r + speed * 0.006, vy / speed, -vx / speed, here * 0.7 * Math.min(1, left * 8));
    }
  }

  #lying({ sizes }: Weather, ledge: Ledge, here: number) {
    const { box, snow, beads, trails } = ledge, step = sizes.tight * ledge.by;
    if (!here) return;
    for (const { u, from, to, r, left } of trails) this.#trail(box.x + u, box.y + from, box.y + to, r, here * left * 0.3);
    for (const { u, v, r, speed, from } of beads) {
      if (speed) this.#trail(box.x + u, box.y + from, box.y + v, r, here * 0.3);
      this.#sprite(shapes.bead, box.x + u, box.y + v, r, r * (1.12 + speed * 0.004), 1, 0, here * 0.85);
    }
    for (let i = 1; i < snow.length; i++) {
      const left = snow[i - 1]!, right = snow[i]!;
      if (left < 0.05 && right < 0.05) continue;
      const a = (i - 1) * step, b = Math.min(i * step, box.width);
      this.#add(false, box.x + a, box.x + b, box.y + outline(ledge, a), box.y + outline(ledge, b), left, right, hangs(ledge, i - 1), hangs(ledge, i), shapes.cap, here, 0, 0);
    }
  }
  #trail(x: number, from: number, to: number, r: number, alpha: number) {
    if (to - from > 1) this.#sprite(shapes.trail, x, (from + to) / 2, r * 0.75, (to - from) / 2, 1, 0, alpha);
  }
}
