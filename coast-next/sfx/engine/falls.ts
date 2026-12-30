import type { Landing } from '../../../coastal/effects/ledges';
import type { Box, Ledge } from '../../../coastal/effects/weather';
import { Air } from './air';
import { FAR, NEAR, type Chance, type Dust, type Matter, type Piece, type Settings } from './matter';
import { between, clamp, noise } from './noise';
import { Piles } from './piles';

/** The most in the air at once, with what came loose, and the most dust. */
const MOST = 1600, SMOKE = 900;

/** Anything that falls: it comes in from outside the screen, goes with the air, and lies down on what it meets. It is told what stands where by `watchLedges`, and knows nothing of how it looks. */
export class Falls implements Landing {
  width = 0; height = 0;
  ledges = new Map<unknown, Ledge>();
  air = new Air();
  pieces: Piece[] = [];
  dust: Dust[] = [];
  /** What lies. Nothing, for what never does. */
  piles?: Piles;
  #set!: Settings; #due = 0; #begun = false;
  constructor(readonly matter: Matter, set: Settings, private chance: Chance = Math.random) {
    const { lies } = matter;
    if (lies) this.piles = new Piles(lies, this.air, chance,
      (off) => { if (this.pieces.length < MOST) this.pieces.push({ ...this.#piece(), ...off, depth: between(0.5, 0.75, chance), r: lies.loose(chance), here: 1, loose: true, age: 0 }); },
      (dust) => { if (this.dust.length < SMOKE) this.dust.push(dust); });
    this.set = set;
  }
  get now() { return this.air.now; }
  get set() { return this.#set; }
  set set(set: Settings) { this.#set = set; this.air.speed = set.speed; this.air.strength = set.strength; if (this.piles) { this.piles.builds = set.builds / 100; this.piles.falls = set.falls / 100; this.piles.wraps = !!set.wraps; } }

  /** Where one thing is, and its size before anything lifts or presses it. */
  place(ledge: Ledge, box: Box, own: { width: number; height: number } = box) { ledge.own = own; ledge.by = own.width ? box.width / own.width : 1; ledge.box = box; }

  /** Something went past here, this fast. */
  stir(x: number, y: number, vx: number, vy: number) {
    const stirs = this.set.stirs / 50;
    if (stirs) for (const piece of this.pieces) {
      const far = Math.hypot(piece.x - x, piece.y - y) / (80 + 30 * stirs);
      if (far < 1) { const pull = (1 - far) * 0.24 * stirs * (0.3 + piece.depth); piece.vx += clamp(vx, -900, 900) * pull; piece.vy += clamp(vy, -900, 900) * pull; }
    }
    this.piles?.brush(x, y, vx, this.set.brushes / 50);
  }

  #piece(): Piece {
    const { chance, matter } = this, which = chance(), depth = which < matter.far ? between(0, FAR, chance) : which < 1 - matter.near ? between(FAR, NEAR, chance) : between(NEAR, 1, chance), r = matter.size(depth, chance);
    return { x: 0, y: 0, vx: 0, vy: 0, depth, r, turn: chance() * 7, sway: between(0.5, 1.4, chance), age: chance() * 9, here: 0, holds: matter.holds(r), loose: false };
  }

  // After a long pause it goes on, it does not catch up.
  step(time: number) { for (let left = Math.min(time, 0.1); left > 1e-4; left -= 1 / 40) this.#step(Math.min(left, 1 / 40)); }
  #step(dt: number) {
    const { air, chance, width, height, matter, piles } = this, wanted = Math.min(MOST - 300, Math.round((matter.many * (this.set.falls / 100) * width * height) / 1e6)), below = Math.abs(this.set.speed) > 14 ? 1 : 0.9;
    air.step(dt);
    let have = 0;
    for (const { loose } of this.pieces) if (!loose) have++;
    // At first it is already all over the screen. After that each one comes in from outside it.
    if (!this.#begun) { this.#begun = true; for (; have < wanted; have++) this.pieces.push({ ...this.#piece(), x: chance() * width, y: chance() * height }); }
    this.#due = Math.min(6, this.#due + (Math.max(0, wanted - have) + wanted * 0.05) * dt * 1.5);
    for (; this.#due > 1 && have < wanted; this.#due--, have++) this.pieces.push({ ...this.#piece(), x: between(-40, width + 40, chance), y: -between(25, 60, chance), here: 1 });
    let over = have - wanted, kept = 0;

    piles?.look(this.ledges.values());
    const open = piles?.open(width, height) ?? [];
    for (const piece of this.pieces) {
      piece.age += dt;
      const fades = !piece.loose && over > 0 && over-- > 0;
      piece.here = clamp(piece.here + (fades ? -dt : dt * 1.6));
      if (fades && !piece.here) continue;
      const { depth, y, x } = piece, wind = air.at(x, y), near = 0.45 + 0.75 * depth, gives = Math.min(1, dt * matter.light * (piece.loose ? 1.35 : 1));
      piece.vx += (wind.x * near + Math.sin(piece.age * piece.sway + piece.turn) * matter.swings * near - piece.vx) * gives;
      piece.vy += (matter.falls(piece) + wind.y * near - piece.vy) * gives;
      piece.x += piece.vx * dt; piece.y += piece.vy * dt;
      if (!fades && depth >= FAR && depth < NEAR && piece.vy > 0 && piles?.lands(piece, x, y, open)) continue;
      if (piece.y > height + 25 || (piece.loose && (piece.x < -60 || piece.x > width + 60 || piece.age > 14))) continue;
      // What the wind takes out on one side comes in on the other, anywhere along it.
      const left = piece.x < -50 && piece.vx < 0, right = piece.x > width + 50 && piece.vx > 0;
      if (left || right) { piece.x = left ? width + 45 : -45; piece.y = chance() * height * below; piece.past = undefined; }
      this.pieces[kept++] = piece;
    }
    this.pieces.length = kept;

    kept = 0;
    for (const one of this.dust) {
      one.age += dt;
      if (one.age > one.lasts) continue;
      const wind = air.at(one.x, one.y);
      one.vx += (wind.x * 0.95 - one.vx) * Math.min(1, dt * 3); one.vy += (wind.y * 0.8 + 14 + (noise(one.x / 70 - air.now * 0.8, one.y / 45) - 0.5) * (30 + 0.3 * Math.abs(wind.x)) - one.vy) * Math.min(1, dt * 2.2);
      one.x += one.vx * dt; one.y += one.vy * dt;
      this.dust[kept++] = one;
    }
    this.dust.length = kept;
    piles?.step(dt, width, height);
  }
}
