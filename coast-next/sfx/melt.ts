/** One point for so many px. Warmth has no edges, the ice gives it some. */
const COARSE = 7;
/** Where a warm pointer has been on one thing. It goes away by itself, and the ice comes back. */
export class Melt {
  wide: number; high: number; heat: Uint8Array;
  #warm: Float32Array;
  constructor(public width: number, public height: number) { this.wide = Math.max(2, Math.ceil(width / COARSE)); this.high = Math.max(2, Math.ceil(height / COARSE)); this.#warm = new Float32Array(this.wide * this.high); this.heat = new Uint8Array(this.wide * this.high); }
  warm(x: number, y: number, reach = 52) {
    for (let j = 0; j < this.high; j++) for (let i = 0; i < this.wide; i++) {
      const far = Math.hypot(((i + 0.5) / this.wide) * this.width - x, ((j + 0.5) / this.high) * this.height - y) / reach;
      if (far < 1) this.#warm[j * this.wide + i] = Math.max(this.#warm[j * this.wide + i]!, 1.25 * (1 - far * far));
    }
  }
  /** Says when nothing of it is left. */
  step(dt: number) {
    let most = 0;
    for (let i = 0; i < this.#warm.length; i++) { const now = (this.#warm[i] = Math.max(0, this.#warm[i]! - dt * (0.03 + 0.1 * this.#warm[i]!))); if (now > most) most = now; this.heat[i] = Math.min(255, now * 255); }
    return most === 0;
  }
}
