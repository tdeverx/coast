import type { EffectInk } from '../../coastal';
import type { Landing } from '../../coastal/effects/ledges';
import type { Ledge } from '../../coastal/effects/weather';
import { Melt } from './melt';
import { SPECIES } from './leaves';
import type { All, ItemName, Values } from './layers';
import { between, clamp, noise, smooth } from './noise';
import { Rope } from './rope';

/**
 * What moves and grows of the effects the kit does not have yet. How it looks is in `paint.ts`. To see whether an idea is any good,
 * not for the app: what stays is made properly in the kit.
 */
export type Piece = { of: 'leaves' | 'confetti'; kind: number; long: number; curl: number; tilt: number; x: number; y: number; vx: number; vy: number; depth: number; size: number; ink: EffectInk; flip: number; flips: number; turn: number; turns: number; sway: number; on?: Ledge | 'foot'; u: number; rest: number };
export type Bead = { u: number; v: number; r: number; to: number; speed: number };
/** What one thing wears. `ice` is how far in the frost has come. */
export type Dressed = { ice: number; melt?: Melt; beads: Bead[]; grown: number; snow?: Float32Array; rope?: Rope; hung?: string };
/** Snow that was brushed off, in the air. */
export type Speck = { x: number; y: number; vx: number; vy: number; r: number; left: number };
const NAMES = ['light', 'leaves', 'confetti', 'frost', 'drops', 'settled', 'lights'] as const;
/** Snow lies in so many places along each thing. */
export const PLACES = 128;

export class Sketch implements Landing {
  now = 0; width = 0; height = 0;
  ledges = new Map<unknown, Ledge>();
  place(ledge: Ledge, box: Ledge['box']) { ledge.box = box; }
  set!: All;
  here = Object.fromEntries(NAMES.map((name) => [name, 0])) as Record<ItemName, number>;
  pieces: Piece[] = [];
  specks: Speck[] = [];
  dressed = new Map<Ledge, Dressed>();
  /** What the wind does to the dust in the light. */
  breeze = 0;
  swags: Rope[] = []; #swagged = '';
  #next = { leaves: 1, confetti: 0.6 }; #gust = 0; #due = { leaves: 0, confetti: 0 };
  pointer = { x: 0, y: 0, there: 0, seen: false };
  /** Nothing is there and nothing comes, so there is nothing to do. */
  get idle() { return !this.pieces.length && !this.specks.length && NAMES.every((name) => !this.set[name].on && !this.here[name]); }

  move(x: number, y: number, vx: number, vy: number) {
    this.pointer.x = x; this.pointer.y = y; this.pointer.seen = true;
    const { set } = this, fast = Math.hypot(vx, vy);
    for (const piece of this.pieces) if (set[piece.of].reacts) {
      const far = Math.hypot(piece.x - x, piece.y - y) / 80;
      if (far > 1 || fast < 60) continue;
      if (piece.on) { piece.on = undefined; piece.rest = 0; piece.vy = -between(60, 180); }
      piece.vx += clamp(vx, -900, 900) * 0.3 * (1 - far); piece.vy += clamp(vy, -900, 900) * 0.3 * (1 - far); piece.flips += (1 - far) * 4;
    }
    if (set.lights.reacts) { for (const rope of this.swags) rope.push(x, y, clamp(vx, -900, 900), clamp(vy, -900, 900)); }
    for (const [{ box }, one] of this.dressed) {
      if (set.lights.reacts) one.rope?.push(x, y, clamp(vx, -900, 900), clamp(vy, -900, 900));
      const u = x - box.x, v = y - box.y;
      if (u < -50 || v < -50 || u > box.width + 50 || v > box.height + 50) continue;
      if (set.frost.reacts && one.ice) (one.melt ??= new Melt(box.width, box.height)).warm(u, v);
      if (set.drops.reacts) one.beads = one.beads.filter((bead) => Math.hypot(bead.u - u, bead.v - v) > 26);
if (set.settled.reacts && one.snow && v > -46 && v < 26) this.#brush(one.snow, box, u, vx);
    }
  }
  leave() { this.pointer.seen = false; }
  #brush(snow: Float32Array, box: Ledge['box'], u: number, vx: number) {
    const last = PLACES - 1;
    for (let i = 0; i <= last; i++) {
      const far = Math.abs((i / last) * box.width - u) / 26, high = snow[i]!;
      if (far > 1 || high < 1) continue;
      const off = high * 0.7 * (1 - far);
      snow[i] = high - off;
      if (Math.random() < off * (box.width / last) * 0.05) this.specks.push({ x: box.x + (i / last) * box.width, y: box.y - high * Math.random(), vx: clamp(vx, -900, 900) * between(0.1, 0.45) + between(-40, 40), vy: between(-150, -20), r: between(0.7, 2.6), left: 1 });
    }
  }

  step(dt: number, blown: (wind: number) => number) {
    this.now += dt;
    for (const name of NAMES) this.here[name] = clamp(this.here[name] + (this.set[name].on ? dt / 1.2 : -dt / 0.9));
    this.pointer.there += ((this.pointer.seen ? 1 : 0) - this.pointer.there) * Math.min(1, dt * 4);
    this.#gust = Math.max(0, this.#gust - dt / 2.4);
    for (const of of ['leaves', 'confetti'] as const) this.#send(of, this.set[of], dt, blown(this.set[of].wind));
    this.#fly(dt, blown);
    for (const speck of this.specks) { speck.vy += 420 * dt; speck.vx *= 1 - 1.4 * dt; speck.vy *= 1 - 1.8 * dt; speck.x += speck.vx * dt; speck.y += speck.vy * dt; speck.left -= dt / 1.5; }
    this.specks = this.specks.filter(({ left }) => left > 0).slice(-500);
    this.breeze = blown(this.set.light.wind);
    this.#dress(dt, blown(this.set.lights.wind));
  }

  #piece(of: Piece['of'], x: number, y: number, vx: number, vy: number) {
    const { colours } = this.set[of], depth = Math.random(), leaf = of === 'leaves', any = Math.random();
    // Now and then one goes past right in front of the eye.
    const near = depth > 0.95 ? 1.9 : 1, streamer = !leaf && any > 0.9;
    const kind = leaf ? [SPECIES.beech, SPECIES.oak, SPECIES.maple, SPECIES.maple, SPECIES.willow][Math.floor(any * 5)]! : any < 0.62 || streamer ? SPECIES.square : any < 0.8 ? SPECIES.round : SPECIES.star;
    this.pieces.push({
      of, kind, x, y, vx, vy, depth, size: (leaf ? between(13, 22) * (kind === SPECIES.maple ? 1.15 : 1) : streamer ? between(20, 34) : between(4, 7)) * (0.6 + 0.6 * depth) * near,
      long: streamer ? 0.09 : kind === SPECIES.square ? between(0.45, 0.8) : 1, curl: leaf ? between(-0.9, 0.9) : streamer ? 9 : between(-0.7, 0.7), tilt: between(-0.5, 0.5),
      ink: colours[Math.floor(Math.random() * colours.length)] ?? 'gold', flip: between(0, 6.28), flips: leaf ? between(-0.5, 0.5) : between(5, 11), turn: between(0, 6.28), turns: between(-1.4, 1.4), sway: between(0, 6.28), u: 0, rest: 0,
    });
  }
  #send(of: Piece['of'], { on, amount, timing }: Values, dt: number, wind: number) {
    if (!on || !this.width) return;
    const much = amount / 100, { width, height } = this;
    const fall = (many: number) => { this.#due[of] += many; while (this.#due[of] > 1) { this.#due[of]--; const back = (wind * height) / 95; this.#piece(of, between(Math.min(0, -back), width + Math.max(0, -back)), -30, wind, 60); } };
    if (timing === 'steady') return fall(dt * much * (of === 'leaves' ? 13 : 60) * (width / 1200));
    this.#next[of] -= dt;
    if (of === 'leaves') {
      if (this.#next.leaves < 0) { this.#next.leaves = between(5, 8); this.#gust = 1; }
      if (this.#gust > 0.35) for (let i = 0; i < 1 + much * 2; i++) if (Math.random() < dt * 26 * much) this.#piece(of, wind < 0 ? width + 30 : -30, between(-0.1, 0.75) * height, Math.sign(wind || 1) * between(300, 620), between(-60, 60));
      return;
    }
    if (this.#next.confetti > 0) return;
    this.#next.confetti = between(4.5, 7);
    for (const [x, way] of [[0.02, 1], [0.98, -1]] as const) for (let i = 0; i < 20 + 150 * much; i++) { const turn = between(0.18, 0.62), speed = between(0.75, 1.9) * height; this.#piece(of, x * width, height + 10, way * Math.sin(turn) * speed, -Math.cos(turn) * speed); }
  }

  #fly(dt: number, blown: (wind: number) => number) {
    const { height, width } = this, winds = { leaves: blown(this.set.leaves.wind), confetti: blown(this.set.confetti.wind) }, open = [...this.ledges.values()].filter(({ dry, box }) => !dry && box.width > 30 && box.width < 0.9 * width && box.y > 0 && box.y < height), lying = new Map<Ledge | 'foot', Piece[]>();
    const slow = Math.min(dt, 0.05);
    for (const piece of this.pieces) {
      const set = this.set[piece.of];
      if (piece.on) {
        const { on } = piece;
        piece.rest += dt;
        if (!set.on || !set.builds || (on !== 'foot' && (on.dry || ![...this.ledges.values()].includes(on)))) { if (Math.random() < dt * 3) { piece.on = undefined; piece.rest = -1; } }
        if (piece.on && on !== 'foot') { piece.x = on.box.x + piece.u * on.box.width; piece.y = on.box.y - 1 - piece.depth * 4; }
        if (piece.on) { const all = lying.get(on) ?? []; all.push(piece); lying.set(on, all); }
        continue;
      }
      const leaf = piece.of === 'leaves', far = 0.55 + 0.6 * piece.depth, was = piece.y, k = leaf ? 1.5 : 1.7;
      piece.sway += slow * (leaf ? 1.5 + 0.9 * (1 - piece.size / 60) : 3.1);
      // A leaf swings like a pendulum: flat and slow at the ends, on its edge and fast in between.
      const swing = Math.cos(piece.sway), gust = leaf && set.timing === 'bursts' ? Math.sign(winds.leaves || 1) * 340 * this.#gust : 0;
      const side = (winds[piece.of] + gust) * far + swing * (leaf ? 125 : 34), down = (leaf ? 58 + 66 * swing * swing : 130) * far;
      piece.vx += (side - piece.vx) * k * slow; piece.vy += (down - piece.vy) * k * slow;
      piece.x += piece.vx * slow; piece.y += piece.vy * slow;
      piece.flip += piece.flips * slow; piece.flips += ((leaf ? 0.35 : 7) - piece.flips) * slow; piece.turn += piece.turns * slow * (leaf ? 0.45 : 1);
      if (leaf) piece.tilt = 0.85 * Math.sin(piece.sway);
      if (piece.rest < 0 || piece.depth < 0.45 || piece.vy < 0) continue;
      for (const ledge of open) {
        const { box } = ledge;
        if (was > box.y || piece.y < box.y || piece.x < box.x + 6 || piece.x > box.x + box.width - 6) continue;
        if (set.builds && Math.random() < 0.7) { piece.on = ledge; piece.u = (piece.x - box.x) / box.width; piece.rest = 0; piece.turn = between(-0.5, 0.5); }
        else if (set.reacts && Math.random() < 0.6) { piece.y = box.y - 1; piece.vy *= -0.45; piece.vx += between(-50, 50); }
        break;
      }
      if (!piece.on && set.builds && piece.y > height - 5) { piece.on = 'foot'; piece.y = height - between(1, 12); piece.rest = 0; piece.turn = between(-0.6, 0.6); }
    }
    // Only so many lie anywhere. The one that has been there longest goes on its way.
    for (const [on, all] of lying) { const most = (on === 'foot' ? width / 6 : on.box.width / 7) * (0.3 + this.set[all[0]!.of].amount / 100); if (all.length > most) { const one = all[0]!; one.on = undefined; one.rest = -1; } }
    this.pieces = this.pieces.filter(({ x, y, on }) => on || (y < height + 40 && x > -400 && x < width + 400)).slice(-1400);
  }

  /** What can wear something: all that has a body, but not what is as wide as the screen. */
  #wears = () => [...this.ledges.values()].filter(({ box, share }) => share > 0.3 && box.width > 24 && box.width < 0.9 * this.width && box.y < this.height + 60 && box.y + box.height > -60 && box.x < this.width && box.x + box.width > 0);
  #dress(dt: number, wind: number) {
    const { frost, drops, settled, lights } = this.set, here = this.here, there = new Set(this.ledges.values()), seconds = this.now;
    for (const ledge of this.dressed.keys()) if (!there.has(ledge)) this.dressed.delete(ledge);
    const gap = Math.round(46 - 26 * (lights.amount / 100));
    for (const ledge of this.#wears()) {
      const { box } = ledge;
      let one = this.dressed.get(ledge);
      if (!one) this.dressed.set(ledge, (one = { ice: 0, beads: [], grown: 0 }));
      if (here.frost) { one.ice = frost.builds ? one.ice + (frost.amount / 100 - one.ice) * Math.min(1, dt * 0.3) : frost.amount / 100; if (one.melt?.step(dt)) one.melt = undefined; } else { one.ice = 0; one.melt = undefined; }
      if (here.drops) this.#bead(one, box, dt, drops); else one.beads = [];
      if (here.settled) {
        const tall = (5 + 24 * (settled.amount / 100)) * Math.min(1, 0.2 + box.width / 190), last = PLACES - 1, snow = (one.snow ??= new Float32Array(PLACES)), ends = Math.min(34, box.width / 2.6);
        for (let i = 0; i <= last; i++) {
          const x = (i / last) * box.width, end = Math.min(x, box.width - x), to = tall * (0.4 + 0.65 * noise(x / 64 + ledge.seed * 3, 1) + 0.22 * noise(x / 17 + ledge.seed, 4)) * Math.sqrt(smooth(-3, ends, end));
          // Something that became smaller cannot hold as much as before, so that slides off at once.
          snow[i] = settled.builds || settled.reacts ? snow[i]! + (to - snow[i]!) * Math.min(1, dt * (snow[i]! > 1.5 * to ? 9 : settled.builds ? 0.2 : 2)) : to;
        }
        // What was brushed steep slides together again.
        const most = (0.9 * box.width) / last;
        for (let i = 0; i < last; i++) { const off = snow[i]! - snow[i + 1]!, over = Math.abs(off) - most; if (over > 0 && i > 3 && i < last - 4) { const slides = Math.sign(off) * over * 0.25; snow[i]! -= slides; snow[i + 1]! += slides; } }
      } else one.snow = undefined;
      const hangs = here.lights && box.width > 110 && box.height > 140;
      if (hangs) {
        const key = `${gap} ${Math.round(box.width / 24)}`, inset = Math.min(14, ledge.corner * 0.6);
        if (one.hung !== key) { one.hung = key; one.rope = new Rope(box.x + inset, box.y + 3, box.x + box.width - inset, box.y + 3, Math.min(34, box.width * 0.13), gap, Math.floor(ledge.seed)); }
        one.rope!.step(dt, box.x + inset, box.y + 3, box.x + box.width - inset, box.y + 3, wind * 9, seconds);
      } else { one.rope = undefined; one.hung = undefined; }
    }
    if (here.lights) {
      const many = Math.max(2, Math.round(this.width / 300)), key = `${gap} ${this.width}`, wide = this.width / many;
      if (this.#swagged !== key) { this.#swagged = key; this.swags = Array.from({ length: many }, (_, i) => new Rope(i * wide, -4, (i + 1) * wide, -4, 58, gap, i * 3)); }
      this.swags.forEach((rope, i) => rope.step(dt, i * wide, -4, (i + 1) * wide, -4, wind * 9, seconds));
    } else { this.swags = []; this.#swagged = ''; }
  }
  #bead(one: Dressed, box: Ledge['box'], dt: number, { amount, builds }: Values) {
    const most = Math.min(260, (box.width * box.height) / 300) * (0.15 + amount / 100);
    one.grown = builds ? Math.min(1, one.grown + dt / 14) : 1;
    const want = most * one.grown;
    if (one.beads.length < want) for (let i = 0; i < (builds ? 1 : 200) && one.beads.length < want; i++) if (!builds || Math.random() < dt * most * 0.25) { const to = 0.9 + 5 * Math.random() ** 3.4; one.beads.push({ u: between(3, box.width - 3), v: between(3, box.height - 3), r: builds ? 0.3 : to, to, speed: 0 }); }
    for (const bead of one.beads) {
      bead.r += (bead.to - bead.r) * Math.min(1, dt * 1.2);
      if (builds) bead.to += dt * 0.05 * bead.r;
      if (bead.r > 5.8) bead.speed = Math.min(190, bead.speed + dt * 130 * (0.4 + noise(bead.u, bead.v / 18)));
      if (!bead.speed) continue;
      bead.v += bead.speed * dt; bead.u += Math.sin(bead.v / 13 + bead.to) * dt * 7;
      for (const other of one.beads) if (other !== bead && other.r > 0 && Math.hypot(other.u - bead.u, other.v - bead.v) < bead.r + other.r) { bead.to = Math.min(7.5, bead.to + other.r * 0.1); other.r = -1; }
      if (Math.random() < dt * 9) { bead.to -= 0.12; one.beads.push({ u: bead.u + between(-1, 1), v: bead.v - bead.r - 2, r: 0.9, to: between(0.7, 1.4), speed: 0 }); }
    }
    one.beads = one.beads.filter((bead) => bead.r > 0 && bead.v < box.height - 2).slice(-320);
  }
}
