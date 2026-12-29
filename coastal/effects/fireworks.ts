import type { Landing } from './ledges';
import { outline, type Ledge } from './weather';

/**
 * What fireworks do, apart from any page. The stars of a burst are worked out on the graphics card from its age alone
 * (`fireworks-card.ts`), so here there is only when and where one goes up, and the few loose sparks that land on things.
 * All of it in px of the page and in seconds.
 */
/** `willow` is gold, hangs long and glitters on its way down. `peony` is round and gone sooner. */
export const kinds = {
  willow: { drag: 1.5, fall: 0.12, tail: 0.75, glitter: 1, lasts: 3.3 },
  peony: { drag: 2.1, fall: 0.1, tail: 0.45, glitter: 0.25, lasts: 2.2 },
} as const;
export type FireworkKind = keyof typeof kinds;
/** Which of the colours it is given each kind burns in. */
export type FireworkInk = 'gold' | 'silver' | 'blue';
export type Shell = { kind: FireworkKind; ink: FireworkInk; x: number; y: number; radius: number; spin: number; tilt: number; start: number; age: number; shed: boolean; lit: boolean };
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
export const lightOf = ({ age, kind }: Pick<Shell, 'age' | 'kind'>) => (age < 0 ? 0 : clamp(age / 0.05) * (0.45 * Math.exp(-age * 7) + 0.55 * Math.exp(-(age * 2.6) / kinds[kind].lasts)) * clamp((kinds[kind].lasts - age) / 0.6));

export class Fireworks implements Landing {
  /** 0 to 1. */
  strength = 0;
  width = 0;
  height = 0;
  now = 0;
  shells: Shell[] = [];
  sparks: Spark[] = [];
  ledges = new Map<unknown, Ledge>();
  #last = 0.5;
  #chance: () => number;
  constructor(chance: () => number = Math.random) { this.#chance = chance; }
  #between = (low: number, high: number) => low + this.#chance() * (high - low);

  /** Nothing is in the air, so there is nothing to draw. */
  get dark() { return !this.shells.length && !this.sparks.length; }
  /** How long it stays dark before the next few go up. */
  get pause() { return this.#between(3, 7) * (1.75 - 1.15 * this.strength); }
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
      const kind: FireworkKind = this.#chance() < 0.55 ? 'willow' : 'peony', unit = Math.min(this.height, 1.35 * this.width);
      const place = this.width * clamp(x, 0.1, 0.9);
      this.shells.push({
        kind, ink: kind === 'willow' ? 'gold' : this.#chance() < 0.5 ? 'silver' : 'blue',
        x: place, y: this.height * this.#between(0.14, 0.34), radius: unit * (kind === 'willow' ? this.#between(0.3, 0.38) : this.#between(0.2, 0.28)),
        spin: this.#between(0, 6.28), tilt: this.#between(-0.6, 0.6), start: place + unit * this.#between(-0.09, 0.09), age: -RISE - at, shed: false, lit: false,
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
    this.shells = this.shells.filter(({ age, kind }) => age < kinds[kind].lasts);
    const open = [...this.ledges.values()].filter(({ dry, box }) => !dry && box.width > 0 && box.y > 0 && box.y < this.height);
    let kept = 0;
    for (const spark of this.sparks) {
      const was = spark.y;
      spark.left -= dt;
      // It weighs next to nothing, so the air holds it back.
      spark.vx *= 1 - 0.9 * dt; spark.vy += (190 - spark.vy) * Math.min(1, 1.5 * dt);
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
    const { fall, drag } = kinds[shell.kind], much = shell.kind === 'willow' ? 34 : 14, gone = 1 - Math.exp(-drag * shell.age);
    for (let i = 0; i < much * (0.5 + this.strength) && this.sparks.length < SPARKS; i++) {
      const way = this.#between(0, 6.28), far = Math.sqrt(this.#chance()) * gone * shell.radius, left = this.#between(1.6, 3.4);
      this.sparks.push({
        x: shell.x + Math.cos(way) * far, y: shell.y + Math.sin(way) * far + fall * shell.age ** 2 * shell.radius,
        vx: Math.cos(way) * far * 0.35, vy: this.#between(30, 90), r: this.#between(0.6, 1.15), ink: shell.ink, left, of: left, turn: this.#between(0, 6), front: true,
      });
    }
  }
}
