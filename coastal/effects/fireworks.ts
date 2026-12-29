import type { Landing } from './ledges';
import type { Blown } from './settings';
import { outline, type Ledge } from './weather';

/**
 * What fireworks do, apart from any page. The stars of a burst are worked out on the graphics card from its age alone
 * (`fireworks-card.ts`), so here there is only when and where one goes up, and the few loose sparks that land on things.
 * All of it in px of the page and in seconds.
 */
/**
 * `willow` hangs long and glitters on its way down. `peony` is a round ball and gone sooner. `ring` is a hoop with a small ball in it.
 * `palm` has a few thick arms that bend over. `crackle` ends in a cloud of small pops.
 * `often` is how likely it is against the others, `size` its radius against the screen, and `sheds` how many loose sparks come out of it.
 */
export const kinds = {
  willow: { drag: 1.5, fall: 0.12, tail: 0.75, glitter: 1, lasts: 3.3, stars: 170, wide: 1, pops: 0, often: 3, size: [0.3, 0.38], sheds: 34 },
  peony: { drag: 2.1, fall: 0.1, tail: 0.45, glitter: 0.25, lasts: 2.2, stars: 170, wide: 1, pops: 0, often: 3, size: [0.18, 0.29], sheds: 14 },
  ring: { drag: 2.2, fall: 0.09, tail: 0.4, glitter: 0.2, lasts: 2.3, stars: 84, wide: 1.25, pops: 0, often: 1.5, size: [0.2, 0.27], sheds: 12 },
  palm: { drag: 1.7, fall: 0.17, tail: 1, glitter: 0.7, lasts: 2.9, stars: 20, wide: 2.3, pops: 0, often: 1.5, size: [0.26, 0.34], sheds: 24 },
  crackle: { drag: 2.3, fall: 0.07, tail: 0.3, glitter: 0.4, lasts: 2.7, stars: 120, wide: 0.9, pops: 1, often: 2, size: [0.2, 0.28], sheds: 18 },
} as const;
export type FireworkKind = keyof typeof kinds;
export const fireworkInks = ['gold', 'silver', 'blue', 'red', 'green', 'violet', 'pink', 'orange', 'teal'] as const;
export type FireworkInk = (typeof fireworkInks)[number];

type Colour = readonly number[];
/** All of them out of the five colours a page has, 0 to 255: some mixed, and some taken further from the ink, or they burn too pale. */
export function inksOf({ ink, warning, accent, success, danger }: Record<'ink' | 'warning' | 'accent' | 'success' | 'danger', Colour>): Record<FireworkInk, Colour> {
  const mix = (one: Colour, other: Colour, much: number) => one.map((part, i) => part + much * (other[i]! - part));
  // Further from the ink, and then as bright again as light can be.
  const deep = (colour: Colour, much: number) => { const far = mix(colour, ink, -much).map((part) => Math.max(0, part)), top = Math.max(...far) || 1; return far.map((part) => (part * 255) / top); };
  const blue = deep(accent, 1);
  return {
    gold: mix(warning, ink, 0.25), silver: ink, blue, red: deep(danger, 0.3), green: deep(success, 0.1),
    violet: deep(mix(blue, danger, 0.35), 0.8), pink: deep(mix(danger, accent, 0.5), 0.8), orange: deep(mix(warning, danger, 0.45), 0.2), teal: deep(mix(success, blue, 0.5), 0.2),
  };
}

/** `heart` is the colour of what is inside it, and with `turns` all of it burns out in that one. */
export type Shell = { kind: FireworkKind; ink: FireworkInk; heart: FireworkInk; turns: boolean; x: number; y: number; radius: number; spin: number; tilt: number; start: number; age: number; shed: boolean; lit: boolean; air: Blown };
export type Spark = { x: number; y: number; vx: number; vy: number; r: number; ink: FireworkInk; left: number; of: number; turn: number; front: boolean };

/** How long one is on its way up. */
export const RISE = 1.15;
const SPARKS = 160;
const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));

/** How far up it is, this long before it bursts: fast at first, and almost still at the top. */
export function rising({ x, y, start }: Pick<Shell, 'x' | 'y' | 'start'>, age: number, foot: number) {
  const left = clamp(-age / RISE), slow = left * left * (0.55 + 0.45 * left);
  return { x: x + (start - x) * left, y: y + (foot - y) * slow };
}
/** How much light it throws on what is round it: a flash, and then its glow. */
export function lightOf(shell: Pick<Shell, 'age' | 'kind' | 'air'>) {
  const { age } = shell, lasts = lastsOf(shell);
  return age < 0 ? 0 : clamp(age / 0.05) * (0.45 * Math.exp(-age * 7) + 0.55 * Math.exp(-(age * 2.6) / lasts)) * clamp((lasts - age) / 0.6);
}
/** How far the wind has taken what burns, in px: nothing at first, while it still flies fast. */
export const carried = ({ age, kind, air }: Pick<Shell, 'age' | 'kind' | 'air'>) => air.wind * (age - (1 - Math.exp(-kinds[kind].drag * age)) / kinds[kind].drag);
/** How long it burns in the air it went up in. */
export const lastsOf = ({ kind, air }: Pick<Shell, 'kind' | 'air'>) => kinds[kind].lasts * air.linger;

export class Fireworks implements Landing, Blown {
  /** 0 to 1, how many. */
  strength = 0;
  /** 0 to 1. */
  often = 0.65;
  /** These two against the usual. */
  size = 1;
  much = 1;
  /** The air they are in, see `blown`. */
  wind = 0;
  gravity = 1;
  linger = 1;
  /** What they burn in. */
  colours: readonly FireworkInk[] = fireworkInks;
  kinds: readonly FireworkKind[] = Object.keys(kinds) as FireworkKind[];
  width = 0;
  height = 0;
  now = 0;
  shells: Shell[] = [];
  sparks: Spark[] = [];
  ledges = new Map<unknown, Ledge>();
  #last = 0.5;
  #before: { kind?: FireworkKind; ink?: FireworkInk } = {};
  #chance: () => number;
  constructor(chance: () => number = Math.random) { this.#chance = chance; }
  #between = (low: number, high: number) => low + this.#chance() * (high - low);

  /** One of them, by how likely each is, and not `not` unless there is nothing else. */
  #pick<One>(all: readonly One[], not?: One, often: (one: One) => number = () => 1) {
    const free = all.filter((one) => one !== not), from = free.length ? free : all;
    let at = this.#chance() * from.reduce((sum, one) => sum + often(one), 0);
    return from.find((one) => (at -= often(one)) < 0) ?? from[from.length - 1]!;
  }

  /** Nothing is in the air, so there is nothing to draw. */
  get dark() { return !this.shells.length && !this.sparks.length; }
  /** How long it stays dark before the next few go up. */
  get pause() { return this.#between(3, 7) * (1.75 - 1.15 * this.often); }
  place(ledge: Ledge, box: Ledge['box']) { ledge.box = box; }

  /** The next few: one, two or three, close after each other. */
  volley() {
    const many = 1 + Math.floor(this.#chance() * (1.2 + 1.8 * this.strength));
    let at = 0;
    for (let i = 0; i < many; i++) {
      // Away from the one before, so they never sit on top of each other.
      let x = this.#between(0.14, 0.86);
      if (Math.abs(x - this.#last) < 0.24) x = this.#last < 0.5 ? x + 0.3 : x - 0.3;
      this.#last = x;
      // Never the same kind or the same colour twice in a row.
      const kind = this.#pick(this.kinds.length ? this.kinds : (Object.keys(kinds) as FireworkKind[]), this.#before.kind, (one) => kinds[one].often), { size } = kinds[kind], unit = Math.min(this.height, 1.35 * this.width);
      const all = this.colours.length ? this.colours : fireworkInks;
      // A willow is at its best in gold.
      const ink = this.#pick(all, this.#before.ink, (one) => (kind === 'willow' && one === 'gold' ? 8 : 1));
      this.#before = { kind, ink };
      const place = this.width * clamp(x, 0.1, 0.9);
      this.shells.push({
        kind, ink, heart: this.#pick(all, ink), turns: this.#chance() < 0.3,
        x: place, y: this.height * this.#between(0.14, 0.34), radius: this.size * unit * this.#between(size[0], size[1]),
        spin: this.#between(0, 6.28), tilt: this.#between(-0.6, 0.6), start: place + unit * this.#between(-0.09, 0.09), age: -RISE - at, shed: false, lit: false, air: { wind: this.wind, gravity: this.gravity, linger: this.linger },
      });
      at += this.#between(0.35, 1.1);
    }
  }

  step(time: number) {
    let left = Math.min(time, 0.1);
    while (left > 0.0001) { const dt = Math.min(left, 1 / 40); left -= dt; this.#step(dt); }
  }
  #step(dt: number) {
    this.now += dt;
    for (const shell of this.shells) {
      shell.age += dt;
      if (shell.age < 0 && shell.age > -RISE && this.#chance() < dt * 34) this.#trail(shell);
      if (!shell.shed && shell.age > 0.75) { shell.shed = true; this.#shed(shell); }
    }
    this.shells = this.shells.filter((shell) => shell.age < lastsOf(shell));
    const open = [...this.ledges.values()].filter(({ dry, box }) => !dry && box.width > 0 && box.y > 0 && box.y < this.height);
    let kept = 0;
    for (const spark of this.sparks) {
      const was = spark.y;
      spark.left -= dt;
      // It weighs next to nothing, so the air holds it back.
      spark.vx += (this.wind - spark.vx) * 0.9 * dt; spark.vy += (190 * this.gravity - spark.vy) * Math.min(1, 1.5 * dt);
      spark.x += (spark.vx + 9 * Math.sin(spark.turn + spark.left * 3)) * dt; spark.y += spark.vy * dt;
      if (spark.front && spark.vy > 0) for (const ledge of open) {
        const u = spark.x - ledge.box.x;
        if (u < 0 || u > ledge.box.width) continue;
        const top = ledge.box.y + outline(ledge, u);
        if (was > top || spark.y < top) continue;
        // It jumps off again, lower each time, and has less left to burn.
        spark.y = top - 0.5; spark.vy *= -this.#between(0.3, 0.5); spark.vx += this.#between(-60, 60); spark.left = Math.min(spark.left, this.#between(0.5, 1.1));
        break;
      }
      if (spark.left > 0 && spark.y < this.height + 20) this.sparks[kept++] = spark;
    }
    this.sparks.length = kept;
  }
  #trail(shell: Shell) {
    if (this.sparks.length >= SPARKS) return;
    const { x, y } = rising(shell, shell.age, this.height + 20), left = this.#between(0.25, 0.6);
    this.sparks.push({ x, y, vx: this.#between(-12, 12), vy: this.#between(10, 60), r: this.#between(0.5, 0.9), ink: 'gold', left, of: left, turn: this.#between(0, 6), front: false });
  }
  /** What comes down out of it and lands on things. */
  #shed(shell: Shell) {
    const { fall, drag, sheds } = kinds[shell.kind], gone = 1 - Math.exp(-drag * shell.age);
    for (let i = 0; i < sheds * this.much * (0.5 + this.strength) && this.sparks.length < SPARKS; i++) {
      const way = this.#between(0, 6.28), far = Math.sqrt(this.#chance()) * gone * shell.radius, left = this.linger * this.#between(1.6, 3.4);
      this.sparks.push({
        x: shell.x + carried(shell) + Math.cos(way) * far, y: shell.y + Math.sin(way) * far + fall * shell.air.gravity * (shell.age / shell.air.linger) ** 2 * shell.radius,
        vx: Math.cos(way) * far * 0.35, vy: this.#between(30, 90), r: this.#between(0.6, 1.15), ink: shell.turns ? shell.heart : shell.ink, left, of: left, turn: this.#between(0, 6), front: true,
      });
    }
  }
}
