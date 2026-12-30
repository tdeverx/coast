import { clamp, noise, smooth } from './noise';

/** One picture point for so many px. */
const COARSE = 1.5;

/** Ice on one thing. It grows in from the edges, a warm pointer melts it, and it freezes over again. */
export class Frost {
  canvas = document.createElement('canvas');
  #wide = 0; #high = 0; #when = new Float32Array(0); #ice = new Float32Array(0); #warm = new Float32Array(0);
  #picture?: ImageData; #drawn = -1; #melting = false;
  grown = 0;
  constructor(public width: number, public height: number, seed: number) {
    const wide = (this.#wide = Math.max(2, Math.round(width / COARSE))), high = (this.#high = Math.max(2, Math.round(height / COARSE)));
    this.canvas.width = wide; this.canvas.height = high;
    this.#when = new Float32Array(wide * high); this.#ice = new Float32Array(wide * high); this.#warm = new Float32Array(wide * high);
    const reach = Math.min(110, 0.5 * Math.min(width, height), 0.24 * Math.max(height, 60));
    for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) {
      const px = x * COARSE, py = y * COARSE, i = y * wide + x, a = px / 17 + seed, b = py / 17 - seed;
      // Pushed about by itself, so it grows in feathers and not in rings.
      const u = a + 0.55 * noise(a * 0.8 + 7, b * 0.8), v = b + 0.55 * noise(a * 0.8, b * 0.8 + 9);
      // Needles run three ways, as ice does.
      let needles = 0;
      for (let way = 0; way < 3; way++) {
        const turn = way * 1.047 + 0.35, along = u * Math.cos(turn) + v * Math.sin(turn), over = v * Math.cos(turn) - u * Math.sin(turn);
        const one = 1 - Math.abs(2 * noise(along * 0.3 + way * 31, over * 2.2) - 1), two = 1 - Math.abs(2 * noise(along * 0.7 + way * 17, over * 5) - 1);
        needles = Math.max(needles, one ** 6 * 0.95, two ** 5 * 0.6);
      }
      const edge = Math.min(px, py, width - px, height - py) / reach, corner = Math.min(Math.hypot(px, py), Math.hypot(width - px, py), Math.hypot(px, height - py), Math.hypot(width - px, height - py)) / (2.1 * reach);
      this.#when[i] = clamp(Math.min(edge, corner) + 0.5 * (0.6 - needles), 0, 2);
      this.#ice[i] = 0.3 + 0.5 * clamp(needles) + 0.2 * (noise(px * 1.7, py * 1.7) - 0.5);
    }
  }
  melt(x: number, y: number, reach = 46) {
    const wide = this.#wide, high = this.#high, r = reach / COARSE, cx = x / COARSE, cy = y / COARSE;
    for (let j = Math.max(0, Math.floor(cy - r)); j < Math.min(high, cy + r); j++) for (let i = Math.max(0, Math.floor(cx - r)); i < Math.min(wide, cx + r); i++) {
      const far = Math.hypot(i - cx, j - cy) / r;
      if (far < 1) { const at = j * wide + i; this.#warm[at] = Math.max(this.#warm[at]!, 1.6 * (1 - far * far)); this.#melting = true; }
    }
  }
  /** `much` is how far in it comes, 0 to 1. */
  step(dt: number, much: number, builds: boolean) {
    this.grown = builds ? this.grown + (1 - this.grown) * Math.min(1, dt * 0.28) : 1;
    const to = this.grown * (0.1 + 1.1 * much);
    if (Math.abs(to - this.#drawn) < 0.004 && !this.#melting) return;
    this.#drawn = to;
    const context = this.canvas.getContext('2d')!, picture = (this.#picture ??= context.createImageData(this.#wide, this.#high)), { data } = picture;
    let warm = false;
    for (let i = 0; i < this.#when.length; i++) {
      const heat = this.#warm[i]!;
      if (heat > 0.002) { warm = true; this.#warm[i] = heat - dt * (0.05 + 0.13 * heat); }
      const there = smooth(0, 0.45, to - this.#when[i]! - Math.max(0, heat)), ice = this.#ice[i]!, at = 4 * i;
      data[at] = 205 + 50 * ice; data[at + 1] = 226 + 29 * ice; data[at + 2] = 255; data[at + 3] = 255 * clamp(there * ice * 0.86);
    }
    this.#melting = warm;
    context.putImageData(picture, 0, 0);
  }
}
