import type { Landing } from './ledges';
import type { Blown } from './settings';
import type { Ledge } from './weather';
import { effectInks, type EffectInk } from './inks';

/** The way something took through it since the last picture, and how fast, in px a second. `much` is how hard it pushes, 0 to 1. */
export type Push = { fromX: number; fromY: number; x: number; y: number; vx: number; vy: number; much: number };
/** How long it goes on turning after that, in seconds. */
const TURNS = 9;
/** How far apart the curls behind it are, in px, by about three. */
const CURL = 24;
const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));

/** What fog does, apart from any page: how far it has drifted, and what pushes it. Its shape and how it swirls are worked out on the graphics card (`fog-card.ts`, `fog-swirl.ts`). */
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
  /** How long it is still turning, in seconds. */
  #turns = 0;
  #push?: Push;
  /** How far whatever stirs it has gone. */
  #way = 0;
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
  /** How fast it drifts. It creeps along by itself, or it would stand like a picture. */
  get pace() { return 7 + this.wind * 0.6; }
  get stirred() { return this.#turns > 0; }
  get inks() { return this.colours.length ? this.colours : effectInks.slice(1, 2); }

  step(time: number) {
    const dt = Math.min(time, 0.1);
    this.now += dt;
    this.#here = clamp(this.#here + (dt / 2.4) * (this.#there ? 1 : -1));
    this.drift += this.pace * dt;
    this.#turns = Math.max(0, this.#turns - dt);
  }
  /** Something went from there to here, this fast. What comes in between two pictures is one push. */
  stir(fromX: number, fromY: number, x: number, y: number, vx: number, vy: number) {
    const much = clamp(Math.hypot(vx, vy) / 260, 0, 0.9);
    if (much < 0.05) return;
    // Air comes round behind it now on one side and now on the other, so it leaves a row of curls that turn against each other.
    this.#way += Math.hypot(x - fromX, y - fromY);
    const side = 0.75 * Math.sin(this.#way / CURL); [vx, vy] = [vx - side * vy, vy + side * vx];
    this.#push = { fromX: this.#push?.fromX ?? fromX, fromY: this.#push?.fromY ?? fromY, x, y, vx: clamp(vx, -1300, 1300), vy: clamp(vy, -1300, 1300), much };
    this.#turns = TURNS * this.linger;
  }
  /** What pushed it since it was last asked. */
  pushed() { const push = this.#push; this.#push = undefined; return push; }
}
