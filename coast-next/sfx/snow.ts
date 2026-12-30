import type { Landing } from '../../coastal/effects/ledges';
import { outline, type Box, type Ledge } from '../../coastal/effects/weather';
import { between, clamp, noise } from './noise';

/**
 * What snow does. It knows nothing of how it looks (`look.ts`). No snow lies anywhere that did not land there: every flake that comes down
 * on something leaves as much as is in it, and the wind and a hand only move that on. All in px and seconds.
 */
export type Set = {
  /** How much of it falls, 0 to 100. */
  falls: number;
  /** How much of it stays lying, and how high that can get, 0 to 100. */
  builds: number;
  /** How fast the air goes, -100 to 100, to the left below 0. */
  speed: number;
  /** How hard it blows, 0 to 100: how rough its gusts are, and how much lying snow it takes along. */
  strength: number;
  /** How much a pointer stirs what falls, 0 to 100. */
  stirs: number;
  /** How much of what lies it brushes off, 0 to 100. */
  brushes: number;
};
export const usual: Set = { falls: 60, builds: 60, speed: 10, strength: 20, stirs: 50, brushes: 50 };

/** `holds`: how much snow is in it, as an area. `loose`: it lay somewhere, and was blown or brushed off. */
export type Flake = { x: number; y: number; vx: number; vy: number; depth: number; r: number; turn: number; sway: number; age: number; here: number; holds: number; loose: boolean; past?: Drift };
/** The snow on one thing, in px of its own: lifted or pressed, it is the same thing with the same snow. */
export type Drift = { ledge: Ledge; wide: number; corner: number; high: Float32Array; seen: number; off: number };

/** Snow the wind lifts off a drift, as fine as smoke. It is taken off there and is gone in the air. It spreads as it goes. */
export type Dust = { x: number; y: number; vx: number; vy: number; r: number; age: number; lasts: number; much: number };

/** The height is known every so many px along. */
export const STEP = 3;
/** Three depths, as through a lens. Further than `FAR` they fall behind everything, nearer than `NEAR` in front of it, both out of focus. Only what is sharp is as far away as the page, and lands on it. */
export const FAR = 0.35, NEAR = 0.8;
const MANY = 900, MOST = 1600, SMOKE = 700, TALLEST = 46;
/** How steep it can lie before it slides. */
const STEEP = 0.75;

export class Snow implements Landing {
  now = 0; width = 0; height = 0;
  ledges = new Map<unknown, Ledge>();
  set: Set = usual;
  flakes: Flake[] = [];
  dust: Dust[] = [];
  /** Which way the wind has been leaning on everything, -1 to 1. It takes a while to turn, as the drifts do. */
  lean = 0;
  drifts = new Map<Ledge, Drift>();
  /** How much is free over a thing before something cuts it off, in px. Nothing said, and there is enough. */
  free = new WeakMap<Ledge, number>();
  #due = 0; #begun = false;
  constructor(private chance: () => number = Math.random) {}

  /** Where one thing is, and its size before anything lifts or presses it. */
  place(ledge: Ledge, box: Box, own: { width: number; height: number } = box) { ledge.own = own; ledge.by = own.width ? box.width / own.width : 1; ledge.box = box; }

  /** How high the highest of it can lie on this. Where little is free it is still up to the setting, only less so. */
  tallest({ wide, ledge }: Pick<Drift, 'wide' | 'ledge'>) {
    const much = this.set.builds / 100, open = TALLEST * much * Math.min(1, 0.3 + wide / 240), free = this.free.get(ledge) ?? Infinity;
    return Math.min(open, free * much ** 0.4);
  }

  /** The air here and now, in px a second. Gusts travel along with it, so they are seen to come past. */
  air(x: number, y: number) {
    const speed = this.set.speed * 4.4, rough = this.set.strength / 100, way = Math.sign(speed) || 1, t = this.now;
    const far = (x - way * t * (120 + Math.abs(speed))) / 520, gust = noise(far, t * 0.22) ** 2 * 1.9 + noise(far * 3.1, y / 260 + t * 0.4) * 0.5 - 0.62;
    // With no speed of its own, hard air only pushes to and fro.
    return { x: speed * (1 + 1.15 * rough * gust) + 210 * rough * (noise(x / 330, y / 330 + t * 0.35) - 0.5), y: 170 * rough * (0.3 + Math.abs(this.set.speed) / 100) * (noise(x / 210 - way * t * 0.6, y / 210 + 40) - 0.5) };
  }

  /** Something went past here, this fast. */
  stir(x: number, y: number, vx: number, vy: number) {
    const stirs = this.set.stirs / 50, brushes = this.set.brushes / 50;
    if (stirs) for (const flake of this.flakes) {
      const far = Math.hypot(flake.x - x, flake.y - y) / (80 + 30 * stirs);
      if (far < 1) { const pull = (1 - far) * 0.24 * stirs * (0.3 + flake.depth); flake.vx += clamp(vx, -900, 900) * pull; flake.vy += clamp(vy, -900, 900) * pull; }
    }
    if (brushes) for (const drift of this.drifts.values()) {
      const { box, by, held } = drift.ledge, wide = 14 + 12 * brushes, v = (y - box.y) / by, u = (x - box.x) / by;
      if (held || u < -wide || u > drift.wide + wide || v < -60 || v > 26) continue;
      const { high } = drift;
      for (let i = 0; i < high.length; i++) {
        const far = Math.abs(i * STEP - u) / wide, lies = high[i]!;
        if (far >= 1 || lies < 0.6 || v < -lies - 14) continue;
        this.#takes(drift, i, lies * Math.min(1, 0.7 * brushes) * (1 - far), clamp(vx, -900, 900) * between(0.12, 0.45, this.chance) * (0.5 + brushes / 2), -between(20, 150, this.chance));
      }
    }
  }
  /** So much of the height there comes loose, into the air. It is all still there, in as many flakes as can be seen. */
  #takes(drift: Drift, i: number, much: number, vx: number, vy: number) {
    drift.high[i]! -= much; drift.off += much * STEP;
    if (drift.off < 20 || this.flakes.length > MOST) return;
    const { box, by, corner, own } = { ...drift.ledge, corner: drift.corner }, holds = drift.off;
    drift.off = 0;
    const many = Math.min(3, Math.floor(holds / 20));
    for (let k = 0; k < many; k++) this.flakes.push({ ...this.#flake(), x: box.x + i * STEP * by, y: box.y + (outline({ box: { x: 0, y: 0, ...own! }, corner }, i * STEP) - drift.high[i]! - 1.5) * by, vx: vx + between(-25, 25, this.chance), vy: vy * between(0.5, 1, this.chance), depth: between(0.5, 0.75, this.chance), r: between(0.7, 2, this.chance), here: 1, holds: holds / many, loose: true, past: drift, age: 0 });
  }

  #smoke({ ledge: { box, by, own }, corner, high }: Drift, i: number, wind: number, force: number) {
    const { chance } = this;
    this.dust.push({ x: box.x + (i * STEP + between(-2, 2, chance)) * by, y: box.y + (outline({ box: { x: 0, y: 0, ...own! }, corner }, i * STEP) - high[i]! - between(0, 2.5, chance)) * by, vx: wind * between(0.4, 0.9, chance), vy: -between(2, 14 + 26 * force, chance), r: chance() < 0.65 ? between(0.45, 0.95, chance) : between(5, 11, chance), age: 0, lasts: between(0.5, 1.7, chance), much: between(0.4, 1, chance) });
  }

  #flake(): Flake {
    const { chance } = this, which = chance(), depth = which < 0.44 ? between(0, FAR, chance) : which < 0.955 ? between(FAR, NEAR, chance) : between(NEAR, 1, chance), crystal = chance() < 0.4;
    const r = depth < FAR ? 0.8 + 2.6 * depth : depth < NEAR ? (crystal ? between(2.4, 6, chance) : between(0.9, 1.8, chance)) * (0.75 + 0.45 * depth) : between(5, 9, chance) + 60 * (depth - NEAR);
    return { x: 0, y: 0, vx: 0, vy: 0, depth, r, turn: chance() * 7, sway: between(0.5, 1.4, chance), age: chance() * 9, here: 0, holds: 6 + 4.5 * Math.min(r, 6), loose: false };
  }

  step(time: number) { for (let left = Math.min(time, 0.1); left > 1e-4; left -= 1 / 40) this.#step(Math.min(left, 1 / 40)); }
  #step(dt: number) {
    this.now += dt;
    const leans = clamp((this.set.speed / 100) * (0.35 + this.set.strength / 70), -1, 1);
    this.lean += (leans - this.lean) * Math.min(1, dt * 0.8);
    const { chance, width, height } = this, wanted = Math.min(MOST - 300, Math.round((MANY * (this.set.falls / 100) * width * height) / 1e6)), way = this.set.speed * 4.4;
    let have = 0;
    for (const { loose } of this.flakes) if (!loose) have++;
    // At first it already snows all over the screen. After that each one comes in from outside it.
    if (!this.#begun) { this.#begun = true; for (; have < wanted; have++) this.flakes.push({ ...this.#flake(), x: chance() * width, y: chance() * height }); }
    this.#due = Math.min(6, this.#due + (Math.max(0, wanted - have) + wanted * 0.05) * dt * 1.5);
    for (; this.#due > 1 && have < wanted; this.#due--, have++) this.flakes.push({ ...this.#flake(), x: between(-40, width + 40, chance), y: -between(25, 60, chance), here: 1 });
    let over = have - wanted;

    this.#look();
    const open = [...this.drifts.values()].filter(({ ledge: { dry, box } }) => !dry && box.y > 0 && box.y < height && box.x < width && box.x + box.width > 0), builds = this.set.builds > 0;
    let kept = 0;
    for (const flake of this.flakes) {
      flake.age += dt;
      const fades = !flake.loose && over > 0 && over-- > 0;
      flake.here = clamp(flake.here + (fades ? -dt : dt * 1.6));
      if (fades && !flake.here) continue;
      const { depth, y, x } = flake, air = this.air(x, y), near = 0.45 + 0.75 * depth, light = flake.loose ? 2.3 : 1.7;
      const falls = flake.loose ? 62 + 18 * flake.r : (26 + 66 * depth) * (depth > NEAR ? 1.5 : 1);
      flake.vx += (air.x * near + Math.sin(flake.age * flake.sway + flake.turn) * 14 * near - flake.vx) * Math.min(1, dt * light);
      flake.vy += (falls + air.y * near - flake.vy) * Math.min(1, dt * light);
      flake.x += flake.vx * dt; flake.y += flake.vy * dt;
      if (builds && !fades && depth >= FAR && depth < NEAR && flake.vy > 0 && this.#lands(flake, x, y, open)) continue;
      if (flake.y > height + 25 || (flake.loose && (flake.x < -60 || flake.x > width + 60 || flake.age > 14))) continue;
      // What the wind takes out on one side comes in on the other, anywhere along it.
      if (flake.x < -50 && flake.vx < 0) { flake.x = width + 45; flake.y = chance() * height * (Math.abs(way) > 60 ? 1 : 0.9); flake.past = undefined; } else if (flake.x > width + 50 && flake.vx > 0) { flake.x = -45; flake.y = chance() * height * (Math.abs(way) > 60 ? 1 : 0.9); flake.past = undefined; }
      this.flakes[kept++] = flake;
    }
    this.flakes.length = kept;
    kept = 0;
    for (const one of this.dust) {
      one.age += dt;
      if (one.age > one.lasts) continue;
      const air = this.air(one.x, one.y);
      one.vx += (air.x * 0.95 - one.vx) * Math.min(1, dt * 3); one.vy += (air.y * 0.8 + 16 - one.vy) * Math.min(1, dt * 2.2);
      one.x += one.vx * dt; one.y += one.vy * dt;
      this.dust[kept++] = one;
    }
    this.dust.length = kept;
    for (const drift of this.drifts.values()) this.#rest(drift, dt);
  }

  /** Everything that can have snow on it has a drift, as long as it is there. */
  #look() {
    const there = new Set(this.ledges.values());
    for (const ledge of this.drifts.keys()) if (!there.has(ledge)) this.drifts.delete(ledge);
    for (const ledge of there) {
      const wide = ledge.own?.width ?? 0;
      if (wide < 16) continue;
      const count = Math.ceil(wide / STEP) + 1;
      let drift = this.drifts.get(ledge);
      if (!drift) this.drifts.set(ledge, (drift = { ledge, wide, corner: ledge.corner, high: new Float32Array(count), seen: this.now, off: 0 }));
      drift.corner = Math.min(ledge.corner / (ledge.by || 1), wide / 2, (ledge.own?.height ?? 0) / 2);
      if (drift.high.length !== count) { const old = drift.high; drift.high = Float32Array.from({ length: count }, (_, i) => old[Math.round((i / (count - 1)) * (old.length - 1))] ?? 0); }
      // Glass that changes its own size shakes some off. Lifted, pressed or scrolled it keeps all of it.
      const grown = Math.abs(wide - drift.wide);
      if (grown > 0.5) for (let i = 0; i < count; i++) this.#takes(drift, i, drift.high[i]! * clamp(grown / 48, 0.03, 0.6), between(-14, 14, this.chance), -10);
      drift.wide = wide;
    }
  }

  /** Whether it came down on something between where it was and where it is, and stays there. */
  #lands(flake: Flake, x: number, y: number, open: Drift[]) {
    for (const drift of open) {
      const { box, by } = drift.ledge;
      if (flake.x < box.x || flake.x > box.x + box.width || flake.y < box.y - 60 * by || y > box.y + 30 * by || drift === flake.past && flake.age < 0.25) continue;
      const u = (flake.x - box.x) / by, i = Math.round(u / STEP), was = clamp(Math.round((x - box.x) / by / STEP), 0, drift.high.length - 1);
      const top = (at: number) => box.y + (outline({ box: { x: 0, y: 0, ...drift.ledge.own! }, corner: drift.corner }, at * STEP) - drift.high[at]!) * by;
      if (flake.y < top(Math.min(i, drift.high.length - 1)) || y > top(was) + 4) continue;
      // Some pass in front, or what stands lower down the page would never get any.
      if (!flake.loose && flake.past !== drift && this.chance() < 0.35) { flake.past = drift; continue; }
      if (!flake.loose && flake.past === drift) continue;
      this.#lie(drift, i, flake.holds);
      return true;
    }
    return false;
  }
  /** As much as is in it is added there, spread over a few px. */
  #lie(drift: Drift, at: number, holds: number) {
    const { high } = drift, last = high.length - 1;
    let all = 0;
    for (let i = -7; i <= 7; i++) all += Math.exp(-(i * i) / 13);
    for (let i = -7; i <= 7; i++) {
      const to = at + i;
      // The higher it lies the less of it holds, and never the same everywhere.
      if (to >= 0 && to <= last) high[to]! += 1.5 * (this.set.builds / 60) ** 0.5 * (holds / STEP) * (Math.exp(-(i * i) / 13) / all) * clamp(1.25 * (1 - high[to]! / Math.max(0.01, this.#room(drift, to))));
    }
  }
  /**
   * The highest it can lie there. In still air long drifts with smaller ones on them, all of them wandering, so it never comes to rest as one mound. Round a corner it thins out, till none holds where that is steep.
   * Wind smooths them into one long slope that is highest on the side it blows to, and there it goes further round the corner.
   */
  #room(drift: Drift, i: number) {
    const { ledge: { seed }, corner, wide } = drift, { lean } = this, hard = Math.abs(lean), u = Math.min(i * STEP, wide), t = this.now, edge = Math.min(u, wide - u), side = (u / wide) * 2 - 1, lee = clamp(side * lean * 1.6);
    const flat = corner ? clamp((edge / corner - 0.2 + 0.14 * lee) / (0.8 - 0.3 * lee)) : clamp(edge / 8 + 0.3);
    const long = noise(u / 58 + seed * 7 + t * 0.012, t * 0.016 + seed), short = noise(u / 19 - seed * 3 - t * 0.02, t * 0.03);
    const still = 0.16 + 0.71 * clamp((long - 0.2) / 0.6) ** 1.2 + 0.24 * short, along = side * Math.sign(lean) * 0.5 + 0.5, blown = 0.1 + 0.8 * along ** 1.7 + 0.16 * (noise(u / 90 + seed * 7 - t * 0.05, seed) - 0.3);
    return this.tallest(drift) * clamp(still + (blown - still) * clamp(hard * 1.3)) * flat * flat * (3 - 2 * flat);
  }

  /** What the snow that lies does: it slides where it is too steep, and the wind takes it along. */
  #rest(drift: Drift, dt: number) {
    const { high, ledge, wide, corner } = drift, last = high.length - 1, own = { box: { x: 0, y: 0, ...ledge.own! }, corner }, base = (i: number) => (i < 0 || i > last ? 1e3 : outline(own, Math.min(i * STEP, wide)));
    const chance = this.chance;
    // Out of sight it snowed too, as much as came down there on average.
    const seen = ledge.box.y > -this.height / 2 && ledge.box.y < this.height * 1.5 && ledge.box.x < this.width * 1.5 && ledge.box.x + ledge.box.width > -this.width / 2, away = this.now - drift.seen;
    if (!seen) return;
    drift.seen = this.now;
    const shows = ledge.box.y > 0 && ledge.box.y < this.height && ledge.box.x < this.width && ledge.box.x + ledge.box.width > 0, unseen = away > 1 ? away : shows ? 0 : dt;
    if (unseen && this.set.falls && !ledge.dry) { const come = 1 - Math.exp((-unseen * this.set.falls) / 2500); for (let i = 0; i <= last; i++) high[i]! += Math.max(0, this.#room(drift, i) - high[i]!) * come; }
    if (ledge.held) return;
    // It melts all the time, slowly while more comes down and in a while when no more does, sooner in some places than in others, so it goes in patches.
    const warm = (0.05 + 0.85 * (1 - clamp(this.set.falls / 15))) * Math.max(dt, away);
    for (let i = 0; i <= last; i++) {
      const more = high[i]! - this.#room(drift, i);
      high[i] = Math.max(0, high[i]! - warm * (0.4 + 1.2 * noise(i * 0.11, ledge.seed * 5)) - (more > 0 ? Math.min(more, dt * (1.5 + more * 0.9)) : 0));
    }

    const middle = this.air(ledge.box.x + ledge.box.width / 2, ledge.box.y), way = Math.sign(middle.x) || 1, hard = this.set.strength / 100;
    // Under a breeze nothing moves. From there on it goes up fast, as real drifting snow does.
    const force = clamp((Math.abs(middle.x) * (0.25 + 1.1 * hard) - 60) / 420, 0, 1.6) * hard ** 0.7;
    if (force > 0) for (let k = 0; k <= last; k++) {
      // Against the wind, so nothing is taken along twice in one go.
      const i = way > 0 ? last - k : k, lies = high[i]!, to = i + way;
      if (lies < 0.15) continue;
      const before = i - way, rise = (lies - base(i)) - (before < 0 || before > last ? lies - base(i) - 3 : high[before]! - base(before));
      // The side the wind is on and the crest give. The lee is sheltered: what is blown there stays, and heaps up over the corner.
      const shelter = clamp(((way > 0 ? i : last - i) / last - 0.4) / 0.4), gives = 1 - 0.97 * shelter * shelter * (3 - 2 * shelter);
      const goes = Math.min(lies * 0.5, dt * force * 12 * gives * clamp(0.35 + rise * 0.5, 0.04, 1.6) * clamp(lies / 3) * (0.8 + 0.4 * noise(i * 0.06 - way * this.now * 1.4, ledge.seed)));
      const flies = goes * (0.03 + 0.05 * force);
      high[i]! -= goes - flies;
      if (to >= 0 && to <= last) high[to]! += goes - flies; else { drift.off += (goes - flies) * STEP; }
      high[i]! -= flies;
      // What flies is dust: low along the drift, and thickest where it leaves it.
      const leaves = way > 0 ? i > last - 6 : i < 6;
      if (this.dust.length < SMOKE && chance() < dt * force * (leaves ? 14 : 2.4) * clamp(lies / 3)) this.#smoke(drift, i, middle.x, force);
    }

    // Too steep, and it slides down that way. It goes by how thick it lies, so it follows a corner round.
    for (let round = 0; round < 2; round++) for (let i = 0; i < last; i++) {
      const steep = high[i]! - high[i + 1]!, over = Math.abs(steep) - STEEP * STEP;
      if (over > 0) { const by = Math.sign(steep) * over * 0.25; high[i]! -= by; high[i + 1]! += by; }
    }
    // It rounds off with time, and sooner where the wind works on it, so a drift is long and not a row of peaks.
    const rounds = Math.min(0.45, dt * (1 + 20 * force));
    for (let i = 1, was = high[0]!; i < last; i++) { const now = high[i]!; high[i] = now + ((was + high[i + 1]!) / 2 - now) * rounds; was = now; }
    // Now and then a lump gets too heavy and comes down.
    if (chance() < dt * 0.012 * (wide / 200)) { const at = Math.floor(chance() * last); if (high[at]! > this.tallest(drift) * 0.6) for (let i = Math.max(0, at - 5); i <= Math.min(last, at + 5); i++) this.#takes(drift, i, high[i]! * 0.55 * (1 - Math.abs(i - at) / 6), between(-12, 12, chance), 5); }
  }
}
