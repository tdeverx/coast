import type { Landing } from './ledges';
import type { Blown } from './settings';
import type { Ledge } from './weather';
import { effectInks, type EffectInk } from './inks';

/** Where something went through it: a hole that drifts along and closes again. `left` goes from 1 to 0. */
export type Gap = { x: number; y: number; r: number; left: number };
/** The most holes at once, as many as the shader looks at. */
export const GAPS = 14;
/** How long one stays open, in seconds. */
const OPEN = 2.6;
const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));

/** What fog does, apart from any page: how far it has drifted, and where it is parted. Its shape is worked out on the graphics card (`fog-card.ts`). */
export class Fog implements Landing, Blown {
  /** 0 to 1, both. */
  strength = 0;
  stands = 0.6;
  /** Against the usual. */
  size = 1;
  colours: readonly EffectInk[] = ['silver'];
  /** The air it is in, see `blown`. */
  wind = 0;
  gravity = 1;
  linger = 1;
  width = 0;
  height = 0;
  now = 0;
  /** How far the wind has taken it, in px. */
  drift = 0;
  gaps: Gap[] = [];
  ledges = new Map<unknown, Ledge>();
  #here = 0;
  #there = false;

  /** How much of all of it there is. It rolls in and thins out slowly. */
  get here() { return this.#here * this.#here * (3 - 2 * this.#here); }
  get gone() { return !this.#there && !this.#here; }
  come(there: boolean) { this.#there = there; }
  place(ledge: Ledge, box: Ledge['box']) { ledge.box = box; }
  /** How far up it stands, as a share of the screen. Heavy air keeps it down. */
  get rises() { return clamp(this.stands / Math.sqrt(this.gravity), 0, 1.2); }
  get inks() { return this.colours.length ? this.colours : effectInks.slice(1, 2); }

  step(time: number) {
    const dt = Math.min(time, 0.1);
    this.now += dt;
    this.#here = clamp(this.#here + (dt / 2.4) * (this.#there ? 1 : -1));
    // It creeps along by itself, or it would stand like a picture.
    const pace = 7 + this.wind * 0.6;
    this.drift += pace * dt;
    for (const gap of this.gaps) { gap.left -= dt / (OPEN * this.linger); gap.x += pace * dt; gap.r += 16 * dt; }
    this.gaps = this.gaps.filter(({ left }) => left > 0);
  }
  /** Something went past here, this fast in px a second. */
  stir(x: number, y: number, speed: number) {
    const last = this.gaps.at(-1), much = clamp(speed / 700, 0, 1);
    if (much < 0.08) return;
    if (last && Math.hypot(last.x - x, last.y - y) < 38) { last.left = Math.max(last.left, 0.4 + 0.6 * much); return; }
    if (this.gaps.length >= GAPS) this.gaps.shift();
    this.gaps.push({ x, y, r: 60 + 60 * much, left: 0.4 + 0.6 * much });
  }
}
