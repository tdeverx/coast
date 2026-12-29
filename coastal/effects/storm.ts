import type { Landing } from './ledges';
import type { Blown } from './settings';
import type { Ledge } from './weather';
import { effectInks, type EffectInk } from './inks';

/** What one stretch of a bolt is made of: from where to where in px, how thick, how much of the way down it is, how bright, and how far it glows. */
export const STRETCH = 8;
/** A strike: with a `bolt` that is seen, or only as light in the clouds. */
export type Strike = { x: number; y: number; ink: EffectInk; much: number; age: number; bolt?: Float32Array; lit: boolean };
/** How long it takes to come down, when it lights up a second time, and how long all of it is seen, in seconds. */
export const FALL = 0.09, AGAIN = 0.42, LASTS = 1.9;
/** The least there is between two of them. A screen that flashes more than three times in a second can bring on a seizure: one strike is two soft swells, so this keeps it far below that. */
export const APART = 2.5;
const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));

/** How much light a strike throws: it swells and dies down, and once more, weaker. */
export function lightOf({ age, much }: Pick<Strike, 'age' | 'much'>) {
  const swell = (since: number, rise: number, dies: number) => (since <= 0 ? 0 : clamp(since / rise) * Math.exp(-dies * Math.max(0, since - rise)));
  return much * clamp((LASTS - age) / 0.5) * Math.max(swell(age - FALL * 0.6, 0.07, 4.2), 0.55 * swell(age - AGAIN, 0.12, 3.2));
}
/** How bright the bolt itself is. It is gone sooner than its light. */
export const burns = (strike: Pick<Strike, 'age' | 'much'>) => (strike.age < FALL ? 0.5 * strike.much : lightOf(strike) * clamp((LASTS * 0.6 - strike.age) / 0.4));

/** One that was never there before: a broken line, and thinner ones that leave it on the way down. */
export function boltOf(from: { x: number; y: number }, to: { x: number; y: number }, chance: () => number): Float32Array {
  const rows: number[] = [], between = (low: number, high: number) => low + chance() * (high - low);
  const line = (ax: number, ay: number, bx: number, by: number, thick: number, start: number, end: number, bright: number, deep: number) => {
    const long = Math.hypot(bx - ax, by - ay);
    // Halved again and again, and each half pushed aside: large bends with small ones in them.
    let points = [[ax, ay], [bx, by]];
    for (let push = 0.13; long / (points.length - 1) > 13 && points.length < 65; push *= 0.92) points = points.flatMap((point, i) => {
      const next = points[i + 1];
      if (!next) return [point];
      const wide = next[0]! - point[0]!, high = next[1]! - point[1]!, aside = between(-1, 1) * push * 1.35, half = between(0.4, 0.6);
      return [point, [point[0]! + wide * half - high * aside, point[1]! + high * half + wide * aside]];
    });
    const many = points.length - 1;
    for (let i = 0; i < many; i++) {
      const [x, y] = points[i]!, [u, v] = points[i + 1]!, along = i / many, when = start + (end - start) * along;
      // A branch gets thinner and paler until it is lost. The bolt itself stays as it is.
      const left = deep ? 1 - 0.85 * along : 1 - 0.25 * along;
      rows.push(x!, y!, u!, v!, thick * left, when, bright * left, deep ? 20 : 46);
      if (deep > 1 || i < many * 0.1 || i > many * 0.88 || chance() > (deep ? 0.05 : 0.13)) continue;
      const way = Math.atan2(by - ay, bx - ax) + (chance() < 0.5 ? -1 : 1) * between(0.3, 0.85), far = long * (deep ? between(0.2, 0.4) : between(0.14, 0.42));
      line(u!, v!, u! + Math.cos(way) * far, v! + Math.sin(way) * far, thick * left * 0.55, when, Math.min(1, when + (far / long) * (end - start)), bright * left * 0.62, deep + 1);
    }
  };
  line(from.x, from.y, to.x, to.y, 1.5, 0, 1, 1, 0);
  return new Float32Array(rows);
}

/** What a storm does, apart from any page: how far its clouds have come, and when and where it strikes. Rain is `Weather`. */
export class Storm implements Landing, Blown {
  /** 0 to 1: how low and how dark the clouds are, how often it strikes, and how bright. */
  clouds = 0;
  often = 0.5;
  bright = 0.6;
  colours: readonly EffectInk[] = ['blue'];
  /** The air it is in, see `blown`. */
  wind = 0;
  gravity = 1;
  linger = 1;
  width = 0;
  height = 0;
  now = 0;
  /** How far the wind has taken the clouds, in px. */
  drift = 0;
  strikes: Strike[] = [];
  ledges = new Map<unknown, Ledge>();
  #here = 0;
  #there = false;
  /** Until the next one, in seconds. The first comes soon after the clouds. */
  #left = 0.8;
  #last = 0.5;
  #chance: () => number;
  constructor(chance: () => number = Math.random) { this.#chance = chance; }
  #between = (low: number, high: number) => low + this.#chance() * (high - low);

  get here() { return this.#here * this.#here * (3 - 2 * this.#here); }
  get gone() { return !this.#there && !this.#here && !this.strikes.length; }
  come(there: boolean) { this.#there = there; }
  place(ledge: Ledge, box: Ledge['box']) { ledge.box = box; }
  /** How far down the clouds hang, in px. */
  get hangs() { return this.height * (0.17 + 0.27 * this.clouds); }

  step(time: number) {
    const dt = Math.min(time, 0.1);
    this.now += dt;
    this.#here = clamp(this.#here + (dt / 2.8) * (this.#there ? 1 : -1));
    // They are far up, so they go by slowly.
    this.drift += (6 + this.wind * 0.22) * dt;
    for (const strike of this.strikes) strike.age += dt;
    this.strikes = this.strikes.filter(({ age }) => age < LASTS);
    if (!this.#there || this.#here < 0.6 || !this.often || !this.bright) return;
    this.#left -= dt;
    if (this.#left > 0) return;
    this.strike();
    // Now and then two come close after each other, and then it is quiet for longer.
    this.#left = APART + (this.#chance() < 0.25 ? 0.4 : this.#between(1.5, 9) * (1.9 - 1.75 * this.often));
  }
  strike() {
    let x = this.#between(0.08, 0.92);
    if (Math.abs(x - this.#last) < 0.22) x = this.#last < 0.5 ? x + 0.3 : x - 0.3;
    this.#last = x;
    const all = this.colours.length ? this.colours : effectInks.slice(2, 3), ink = all[Math.floor(this.#chance() * all.length)]!, seen = this.#chance() < 0.6;
    const from = { x: this.width * x, y: this.hangs * this.#between(0.25, 0.5) }, unit = Math.min(this.width, this.height);
    const to = { x: from.x + unit * this.#between(-0.22, 0.22) + this.wind * 0.4, y: this.height * this.#between(0.62, 1.05) };
    this.strikes.push({ x: from.x, y: this.hangs * 0.4, ink, much: this.bright * (seen ? 1 : this.#between(0.45, 0.8)), age: 0, bolt: seen ? boltOf(from, to, this.#chance) : undefined, lit: false });
  }
}
