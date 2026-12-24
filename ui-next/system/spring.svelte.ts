// The spring for anything held or thrown. It is worked out from the clock, not from the
// number of frames, so it lands at the same moment on a slow machine as on a fast one,
// and it carries on at the speed it was let go at.
import { untrack } from 'svelte';
type Value = number | Record<string, number>;
type Options = { response: number; bounce: number };
const each = <T extends Value>(a: T, f: (x: number, k: string) => number): T => typeof a === 'number' ? f(a, '') as T : Object.fromEntries(Object.entries(a).map(([k, x]) => [k, f(x, k)])) as T;
const at = (a: Value, k: string) => typeof a === 'number' ? a : a[k];

export class Spring<T extends Value> {
  #now = $state.raw() as T; #goal = $state.raw() as T; #speed: T; #from: T; #push: T; #since = 0; #last = 0; #frame = 0; #o: number; #z: number;
  constructor(value: T, { response, bounce }: Options) {
    this.#now = this.#goal = this.#from = value; this.#speed = this.#push = each(value, () => 0);
    this.#o = 2 * Math.PI / response; this.#z = Math.min(.999, 1 - bounce);
  }
  get current() { return this.#now; }
  get target() { return this.#goal; }
  set target(v: T) { this.set(v); }
  // Setting a spring never makes the effect that sets it depend on where the spring is.
  set(v: T, how: { instant?: boolean } = {}) { return untrack(() => this.#set(v, how)); }
  #set(v: T, { instant = false }: { instant?: boolean }) {
    const t = performance.now();
    if (instant) {
      cancelAnimationFrame(this.#frame); this.#frame = 0; const dt = (t - this.#last) / 1000, was = this.#now;
      this.#speed = dt > 0 && dt < .1 ? each(v, (x, k) => (x - at(was, k)) / Math.max(dt, .008) * .6 + at(this.#speed, k) * .4) : each(v, () => 0);
      this.#last = t; this.#now = this.#goal = v; return Promise.resolve();
    }
    if (!this.#frame && t - this.#last > 90) this.#speed = each(v, () => 0);
    this.#from = this.#now; this.#push = this.#speed; this.#goal = v; this.#since = t; this.#last = t;
    if (!this.#frame) this.#frame = requestAnimationFrame(this.#step);
    return Promise.resolve();
  }
  #step = () => {
    const now = performance.now(), t = Math.max(0, now - this.#since) / 1000, o = this.#o, z = this.#z, d = o * Math.sqrt(1 - z * z), e = Math.exp(-z * o * t), c = Math.cos(d * t), s = Math.sin(d * t); let rest = true;
    const speed: Record<string, number> = {};
    this.#now = each(this.#goal, (g, k) => {
      const x = at(this.#from, k) - g, b = (at(this.#push, k) + z * o * x) / d, off = e * (x * c + b * s); speed[k] = -z * o * off + e * d * (b * c - x * s);
      const size = Math.max(1, Math.abs(x)); if (Math.abs(off) > .0008 * size || Math.abs(speed[k]) > .01 * size) rest = false; return g + off;
    });
    this.#speed = (typeof this.#goal === 'number' ? speed[''] : speed) as T; this.#last = now;
    if (rest) { this.#now = this.#goal; this.#frame = 0; } else this.#frame = requestAnimationFrame(this.#step);
  };
}
