import { createSpring, springTo, stepSpring } from '../materials/liquid-glass/vendor';
import { springOf } from '../tokens/motion';
import type { Blown } from './settings';

/**
 * What rain and snow do. It knows nothing of the page: it is told where things stand, moves on by a little time, and
 * says what there is to draw (`marks.ts`). All of it in px of the page and in seconds.
 */
export type WeatherKind = 'rain' | 'snow';
/** The sizes it works with, all of them tokens. */
export type Sizes = { line: number; tight: number; nest: number; gap: number };
export type Box = { x: number; y: number; width: number; height: number };

type Bead = { u: number; v: number; r: number; speed: number; from: number; age: number };
type Trail = { u: number; from: number; to: number; r: number; left: number };
/** Something that weather lands on. */
export type Ledge = {
  box: Box;
  corner: number;
  /** Which layer it stands in, counted from the back. */
  layer: number;
  /** How much of it there is, from 0 to 1. */
  share: number;
  /** Out of the weather: it stands on a blur, or it is not there. */
  dry: boolean;
  /** Something stands in front of it for a while, like a side: nothing new comes to lie, and what lies there stays. */
  held: boolean;
  /** How much larger than itself it is drawn: lifted or pressed, it is the same thing with the same snow. */
  by: number;
  /** Its size before anything lifts, presses or pulls it. */
  own?: { width: number; height: number };
  /** How high the snow lies, one for every `tight` px of its own. */
  snow: Float32Array;
  /** How far it hangs over the edge in the same places, as a share of its height. */
  lip: Float32Array;
  /** Makes its drifts its own: no two look alike. */
  seed: number;
  beads: Bead[];
  trails: Trail[];
  /** When it was last on the screen. */
  seen: number;
};
type Flake = { x: number; y: number; vx: number; vy: number; depth: number; r: number; turn: number; sway: number; age: number; here: number; kind: WeatherKind; loose: boolean };
type Drop = { x: number; y: number; vx: number; vy: number; r: number; left: number };

/** From here on it falls in front of things, nearer than that and further than `BEHIND` it lands on them. */
export const BEHIND = 0.35, FRONT = 0.88;
/** The most there is at once, for every million px of screen at full strength. */
const MANY = { snow: 330, rain: 260 };
const MOST = 700;
const GRAVITY = 900;
/** How steep snow lies before it slides down, as height over width. */
const STEEP = 0.55;

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const between = (low: number, high: number, chance: () => number) => low + chance() * (high - low);

/** How far the outline has come down from the top, this far along. A corner is a quarter of a circle, near enough to the kit's. */
export function outline({ box: { width, height }, corner }: Pick<Ledge, 'box' | 'corner'>, u: number) {
  const round = Math.min(corner, width / 2, height / 2), off = round - Math.min(u, width - u);
  return off <= 0 ? 0 : round - Math.sqrt(Math.max(0, round * round - off * off));
}

/** How far it hangs over the edge there. What is low, like a button, keeps its label free. */
export const hangs = ({ box, snow, lip }: Ledge, i: number) => Math.min(box.height / 10, snow[i]! * lip[i]!);

export function makeLedge(layer: number, now: number, seed = Math.random() * 100): Ledge {
  return { box: { x: 0, y: 0, width: 0, height: 0 }, corner: 0, layer, share: 1, dry: false, held: false, by: 1, snow: new Float32Array(0), lip: new Float32Array(0), seed, beads: [], trails: [], seen: now };
}

export class Weather implements Blown {
  kind: WeatherKind = 'snow';
  /** 0 to 1. */
  strength = 0;
  /** How large a flake or a drop is, against the usual. */
  size = 1;
  /** How much of it stays on what it lands on, 0 to 1. */
  settles = 1;
  /** A downpour: twice as much rain, and faster. */
  pours = false;
  /** The air it falls through, see `blown`. */
  wind = 0;
  gravity = 1;
  linger = 1;
  width = 0;
  height = 0;
  now = 0;
  flakes: Flake[] = [];
  drops: Drop[] = [];
  /** Whatever it can land on, by whatever the page knows it by. */
  ledges = new Map<unknown, Ledge>();
  /** How many came down since the last step. */
  #owed = 0;
  #here = createSpring();
  #chance: () => number;
  constructor(public sizes: Sizes, chance: () => number = Math.random) { this.#chance = chance; }

  /** How much of it all there is, on refocus. */
  get here() { return clamp(this.#here.value); }
  get gone() { return this.here < 0.002 && !this.#here.target; }
  come(there: boolean) { springTo(this.#here, Number(there), springOf('refocus')); }
  /** Nothing is left of it, for when it starts anew. */
  clear() {
    this.flakes = []; this.drops = [];
    for (const ledge of this.ledges.values()) { ledge.snow.fill(0); ledge.beads = []; ledge.trails = []; }
  }

  /** The highest snow lies: the top of a drift, most of a gap at the usual strength. Never more than one: a row cuts off what stands out further. */
  get most() { return this.sizes.gap * Math.min(0.95, 0.25 + this.strength) * Math.max(0.001, this.settles); }
  /** On the screen or half of one away. A finger brings that into sight before anybody hears of it, so there is weather on it already. */
  near({ x, y, width, height }: Box) {
    const wide = this.width / 2, high = this.height / 2;
    return width > 0 && y > -height - high && y < this.height + high && x > -width - wide && x < this.width + wide;
  }
  /** As high as snow can lie there. Uneven, and nothing on the steep part of a corner. */
  #room(ledge: Ledge, i: number) {
    const { width, height } = ledge.box, step = this.sizes.tight * ledge.by, u = Math.min(i * step, width), round = Math.min(ledge.corner, width / 2, height / 2);
    const edge = Math.min(u, width - u), flat = round ? clamp((edge / round - 0.25) / 0.75) : clamp(edge / this.sizes.nest + 0.3);
    // The drifts wander, a few px a minute, so it never settles however long it snows.
    const bumps = 0.62 + 0.25 * Math.sin(u * 0.041 + ledge.seed + this.now * 0.021) + 0.13 * Math.sin(u * 0.13 + ledge.seed * 3 - this.now * 0.034);
    // What is narrow holds less.
    return this.most * bumps * flat * flat * (3 - 2 * flat) * clamp(width / (4 * this.sizes.gap), 0.4);
  }

  /** Snow hangs over the edge in lobes, some long and some short, with stretches between them where it only just does. */
  #lip(seed: number, count: number) {
    return Float32Array.from({ length: count }, (_, i) => {
      const u = i * this.sizes.tight;
      return 0.08 + 0.8 * clamp(0.36 + 0.4 * Math.sin(u * 0.067 + seed * 5) + 0.24 * Math.sin(u * 0.029 + seed * 2) + 0.16 * Math.sin(u * 0.21 + seed)) ** 1.4;
    });
  }
  /**
   * It stands here now, and `own` is its size before anything lifts, presses or pulls it. Only a size of its own that changes shakes snow off:
   * what scrolls, moves, or is drawn larger or smaller takes what lies on it along.
   */
  place(ledge: Ledge, box: Box, own: { width: number; height: number } = box) {
    const was = ledge.own, by = own.width ? box.width / own.width : 1, step = this.sizes.tight, count = Math.max(2, Math.ceil(own.width / step) + 1);
    const before = ledge.box, grown = was ? Math.abs(own.width - was.width) + Math.abs(own.height - was.height) : 0;
    ledge.own = own;
    ledge.box = box; ledge.by = by;
    if (ledge.lip.length !== count) ledge.lip = this.#lip(ledge.seed, count);
    if (!before.width) { ledge.snow = new Float32Array(count); return; }
    if (grown > 0.5) this.shake(ledge, clamp(grown / (3 * this.sizes.gap), 0.03, 0.6));
    if (ledge.snow.length !== count) {
      const old = ledge.snow, next = new Float32Array(count);
      for (let i = 0; i < count; i++) next[i] = old[Math.round((i / (count - 1)) * (old.length - 1))] ?? 0;
      ledge.snow = next;
    }
  }

  /** This much of its snow comes loose. `near` keeps it to one spot, in px along it, and `push` is how fast that was hit. */
  shake(ledge: Ledge, share: number, near?: number, push = 0) {
    const step = this.sizes.tight * ledge.by, chance = this.#chance;
    for (let i = 0; i < ledge.snow.length; i++) {
      const lies = ledge.snow[i]!, u = i * step;
      if (lies < 0.2 || (near !== undefined && Math.abs(u - near) > this.sizes.gap)) continue;
      ledge.snow[i] = lies * (1 - share);
      if (ledge.dry || chance() > share * lies * 0.5 || this.flakes.length > MOST) continue;
      this.flakes.push({ ...this.#flake(), x: ledge.box.x + u, y: ledge.box.y + outline(ledge, u) - lies, vx: push * between(0.2, 0.5, chance) + between(-14, 14, chance), vy: between(-30, 10, chance), depth: FRONT, r: this.sizes.line * between(0.4, 0.9, chance), here: 1, loose: true });
    }
  }
  /** Something went past here, this fast: it takes flakes along, and snow it touches. */
  stir(x: number, y: number, vx: number, vy: number) {
    const reach = 5 * this.sizes.gap;
    for (const flake of this.flakes) {
      if (flake.kind !== 'snow') continue;
      const far = Math.hypot(flake.x - x, flake.y - y);
      if (far > reach) continue;
      const pull = (1 - far / reach) * 0.22 * flake.depth;
      flake.vx += clamp(vx, -900, 900) * pull; flake.vy += clamp(vy, -900, 900) * pull;
    }
    for (const ledge of this.ledges.values()) {
      const { box } = ledge, u = x - box.x;
      if (u > 0 && u < box.width && Math.abs(y - box.y) < this.sizes.nest + this.most) this.shake(ledge, 0.5, u, clamp(vx, -400, 400));
    }
  }

  #flake(): Flake {
    const chance = this.#chance, depth = chance() ** 1.3;
    if (this.kind === 'rain') return { x: 0, y: 0, vx: 0, vy: (520 + 620 * depth) * (this.pours ? 1.3 : 1) * this.gravity, depth, r: this.size * this.sizes.line * (0.28 + 0.3 * depth), turn: 0, sway: 0, age: 0, here: 0, kind: 'rain', loose: false };
    return { x: 0, y: 0, vx: 0, vy: (20 + 58 * depth) * this.gravity * between(0.85, 1.15, chance), depth, r: this.size * this.sizes.line * (0.45 + 1.5 * depth ** 2.2) * between(0.8, 1.2, chance), turn: chance() * 7, sway: between(0.5, 1.3, chance), age: chance() * 9, here: 0, kind: 'snow', loose: false };
  }
  /** One more: from above the screen, or anywhere on it for snow that has just begun. */
  #add(which: 'next' | 'new') {
    const flake = this.#flake(), rain = flake.kind === 'rain', margin = rain ? this.height * 0.1 : this.sizes.gap * 3;
    flake.x = between(-margin, this.width + margin, this.#chance);
    if (which === 'new' && !rain) flake.y = this.#chance() * this.height;
    else { flake.y = -between(0, which === 'new' ? this.height : margin, this.#chance); flake.here = 1; }
    this.flakes.push(flake);
  }

  step(time: number) {
    // After a long pause it goes on, it does not catch up. Rain is too fast for one long step.
    let left = Math.min(time, 0.1);
    while (left > 0.0001) { const dt = Math.min(left, 1 / 40); left -= dt; this.#step(dt); }
  }

  #step(dt: number) {
    this.now += dt;
    stepSpring(this.#here, dt);
    const { wind, sizes, kind } = this, chance = this.#chance;
    const wanted = Math.min(MOST, Math.round((MANY[kind] * (this.pours && kind === 'rain' ? 2 : 1) * this.strength * this.width * this.height) / 1e6));
    let have = 0;
    for (const flake of this.flakes) if (flake.kind === kind && !flake.loose) have++;
    // For one that is down another comes in from above. More than that are new: rain is over the screen in a moment, snow would take half a minute.
    for (; have < wanted; have++) this.#add(this.#owed-- > 0 ? 'next' : 'new');
    this.#owed = 0;
    let over = have - wanted;

    const open = [...this.ledges.values()].filter(({ dry, box }) => !dry && box.width > 0 && box.y > 0 && box.y < this.height && box.x < this.width && box.x + box.width > 0);
    let kept = 0;
    for (const flake of this.flakes) {
      flake.age += dt;
      const stays = flake.kind === kind;
      const fades = !stays || (!flake.loose && over > 0 && over-- > 0);
      flake.here = clamp(flake.here + (fades ? -dt * 1.6 : dt * 1.6));
      if (fades && !flake.here) continue;
      const y = flake.y;
      if (flake.kind === 'snow') {
        // It gives in to the wind sooner the lighter it is, and swings on its way down.
        const drift = wind * (0.5 + flake.depth) + Math.sin(flake.age * flake.sway + flake.turn) * 13 * (0.4 + flake.depth);
        const falls = this.gravity * (flake.loose ? 95 : 20 + 58 * flake.depth);
        flake.vx += (drift - flake.vx) * Math.min(1, dt * 1.7);
        flake.vy += (falls - flake.vy) * Math.min(1, dt * (flake.loose ? 2.6 : 1.7));
      } else flake.vx = wind * 2.4 * (0.6 + flake.depth);
      flake.x += flake.vx * dt; flake.y += flake.vy * dt;
      let hit = false;
      if (!flake.loose && flake.depth > BEHIND && flake.depth < FRONT && !fades) for (const ledge of open) {
        const u = flake.x - ledge.box.x;
        if (u < 0 || u > ledge.box.width) continue;
        const top = ledge.box.y + outline(ledge, u) - (ledge.snow[Math.round(u / (sizes.tight * ledge.by))] ?? 0);
        // Half of them go on, or what stands lower down the page would never get any.
        if (y > top || flake.y < top || chance() < 0.5) continue;
        if (flake.kind === 'snow') this.#lie(ledge, u, flake.r); else this.#splash(ledge, flake.x, top, u);
        hit = true;
        break;
      }
      const margin = this.height * 0.12 + 3 * sizes.gap;
      if (hit || flake.y > this.height + sizes.gap || (flake.loose && flake.age > 12)) { if (stays && !flake.loose) this.#owed++; continue; }
      // What the wind takes out on one side comes in on the other.
      if (flake.x < -margin) flake.x = this.width + margin; else if (flake.x > this.width + margin) flake.x = -margin;
      this.flakes[kept++] = flake;
    }
    this.flakes.length = kept;

    kept = 0;
    for (const drop of this.drops) {
      drop.vy += GRAVITY * this.gravity * dt; drop.x += drop.vx * dt; drop.y += drop.vy * dt; drop.left -= dt;
      if (drop.left > 0 && drop.y < this.height + sizes.gap) this.drops[kept++] = drop;
    }
    this.drops.length = kept;
    for (const ledge of this.ledges.values()) this.#rest(ledge, dt, chance);
  }

  /** A flake comes to lie, and makes its spot a little higher. */
  #lie(ledge: Ledge, u: number, r: number) {
    const at = u / (this.sizes.tight * ledge.by), much = 1.4 * (1 + 0.6 * r);
    for (let i = Math.max(0, Math.floor(at) - 4); i <= Math.min(ledge.snow.length - 1, Math.ceil(at) + 4); i++) {
      const room = this.#room(ledge, i);
      // More of it stays where a drift is, so it is uneven from the first flakes on.
      if (ledge.snow[i]! < room) ledge.snow[i] = Math.min(room, ledge.snow[i]! + (much * room * 1.6 / this.most) * Math.exp(-((i - at) ** 2) / 6));
    }
  }
  #splash(ledge: Ledge, x: number, y: number, u: number) {
    const chance = this.#chance, { line } = this.sizes;
    for (let i = 0; i < 3 && this.drops.length < 240; i++) this.drops.push({ x, y: y - line / 2, vx: between(-85, 85, chance), vy: -between(50, 170, chance), r: line * between(0.22, 0.42, chance), left: this.linger * between(0.16, 0.34, chance) });
    if (chance() < 0.4 * this.settles) this.#bead(ledge, u, outline(ledge, u) + line);
  }
  #bead(ledge: Ledge, u: number, v: number) {
    const { width, height } = ledge.box, many = this.settles * (2 + (width * height * this.strength) / 5200);
    if (ledge.beads.length < Math.min(many, 60)) ledge.beads.push({ u, v, r: this.sizes.line * between(0.4, 0.95, this.#chance), speed: 0, from: v, age: 0 });
  }

  /** What lies or hangs on something, and what becomes of it. */
  #rest(ledge: Ledge, dt: number, chance: () => number) {
    const { snow, box } = ledge, { tight, line } = this.sizes, seen = this.near(box);
    if (this.kind === 'snow' && !ledge.dry && this.strength) {
      // It snowed out of sight too, so what scrolls into view is not bare.
      if (seen) { const away = this.now - ledge.seen; if (away > 1) for (let i = 0; i < snow.length; i++) snow[i] = Math.max(snow[i]!, this.#room(ledge, i) * clamp((away * this.strength) / 40, 0, 0.9)); }
    } else if (!(ledge.held && this.kind === 'snow' && this.strength)) for (let i = 0; i < snow.length; i++) if (snow[i]) snow[i] = Math.max(0, snow[i]! - (dt * (this.kind === 'rain' ? 2.2 : 9)) / this.linger);
    if (!seen) { if (ledge.beads.length || ledge.trails.length) { ledge.beads = []; ledge.trails = []; } return; }
    ledge.seen = this.now;
    // Too steep, and it slides to the lower side. Less snow than before, and it settles.
    for (let i = 1; i < snow.length; i++) {
      const steep = snow[i]! - snow[i - 1]!, much = Math.abs(steep) - STEEP * tight;
      if (much > 0) { const by = Math.sign(steep) * much * 0.25; snow[i]! -= by; snow[i - 1]! += by; }
    }
    // And it rounds off with time.
    for (let i = 1, before = snow[0]!; i < snow.length - 1; i++) { const was = snow[i]!; snow[i] = was + ((before + snow[i + 1]!) / 2 - was) * Math.min(1, dt * 0.9); before = was; }
    // Fine snow, too small to see, gets everywhere: also to what lies in the lee of something else.
    if (this.kind === 'snow') for (let i = 0; i < snow.length; i++) { const room = this.#room(ledge, i); if (snow[i]! > room) snow[i] = Math.max(room, snow[i]! - dt * 6); else if (!ledge.dry && snow[i]! < room * 0.6) snow[i]! += (dt * this.strength * 0.2 * room) / this.most; }
    // Now and then a lump gets too heavy and comes down.
    if (this.kind === 'snow' && !ledge.dry && chance() < dt * 0.012) { const i = Math.floor(chance() * snow.length); if (snow[i]! > this.most * 0.6) this.shake(ledge, 0.55, i * tight * ledge.by); }

    const wet = this.kind === 'rain' && !ledge.dry;
    // Rain on the face of it, and not only along the top.
    if (wet && chance() < dt * this.strength * (box.width * box.height) / 26000) this.#bead(ledge, between(line, box.width - line, chance), between(0.05, 0.8, chance) * box.height);
    let kept = 0;
    for (const bead of ledge.beads) {
      bead.age += dt;
      const heavy = line * 1.05, foot = box.height - outline(ledge, bead.u) - bead.r;
      if (bead.speed || bead.r > heavy) {
        // Runs in fits and starts, takes along what is in its way, and leaves a little behind.
        const pace = 30 + 80 * clamp(Math.sin(bead.age * 5.3 + bead.u) + 0.6);
        bead.speed += (pace - bead.speed) * Math.min(1, dt * 7);
        bead.v += bead.speed * dt; bead.r -= dt * line * 0.16;
        for (const other of ledge.beads) if (other !== bead && other.r > 0 && other.v > bead.v - bead.r && Math.hypot(other.u - bead.u, other.v - bead.v) < other.r + bead.r + 0.5) { bead.r = Math.min(line * 1.5, Math.cbrt(bead.r ** 3 + other.r ** 3)); bead.u += (other.u - bead.u) * 0.3; other.r = 0; }
        if (bead.r < line * 0.45) { ledge.trails.push({ u: bead.u, from: bead.from, to: bead.v, r: bead.r, left: 1 }); bead.speed = 0; bead.from = bead.v; }
        if (bead.v > foot) {
          ledge.trails.push({ u: bead.u, from: bead.from, to: foot, r: bead.r, left: 1 });
          if (this.drops.length < 240) this.drops.push({ x: box.x + bead.u, y: box.y + box.height, vx: 0, vy: 0, r: bead.r * 0.7, left: 1.4 });
          bead.r = 0;
        }
      } else bead.r += dt * (wet ? line * 0.05 * chance() : -line * 0.3);
      if (bead.r > line * 0.2 && bead.v < box.height) ledge.beads[kept++] = bead;
    }
    ledge.beads.length = kept;
    ledge.trails = ledge.trails.filter((trail) => (trail.left -= (dt * 0.9) / this.linger) > 0);
  }
}
