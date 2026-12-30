import { outline, type Ledge } from '../../../coastal/effects/weather';
import type { Air } from './air';
import { STEP, type Chance, type Dust, type Lies, type Pile, type Piece } from './matter';
import { between, clamp, noise } from './noise';

/** What is known of one that comes loose from a pile. The rest is up to what falls. */
export type Off = Pick<Piece, 'x' | 'y' | 'vx' | 'vy' | 'holds' | 'past'>;
/** How long one answer to how much can lie holds, in seconds. It changes slowly, and asking costs. */
const HOLDS = 0.25;

/**
 * What lies on things. Nothing lies anywhere that did not land there: a piece that comes down leaves as much as is in it, and the wind and a hand only move that on. All in px and seconds.
 */
export class Piles {
  all = new Map<Ledge, Pile>();
  /** How much is free over a thing before something cuts it off, in px. Nothing said, and there is enough. */
  free = new WeakMap<Ledge, number>();
  /** How much of it stays lying, 0 to 1, and how much of it comes down right now. */
  builds = 0; falls = 0;
  /** See `Settings`. */
  wraps = false;
  constructor(private lies: Lies, private air: Air, private chance: Chance, private gives: (off: Off) => void, private smokes: (dust: Dust) => void) {}

  /** How high the highest of it can lie on this. Where little is free it is still up to the setting, only less so. */
  tallest({ wide, ledge }: Pick<Pile, 'wide' | 'ledge'>) {
    const open = this.lies.tallest * this.builds * Math.min(1, 0.3 + wide / 240), free = this.free.get(ledge);
    return free === undefined ? open : Math.min(open, free * this.builds ** 0.4);
  }
  /** Where the thing itself ends, this far along, in px under its top. */
  #base({ ledge, corner }: Pile, u: number) { return outline({ box: { x: 0, y: 0, ...ledge.own! }, corner }, u); }
  #top(pile: Pile, i: number) {
    const { ledge: { box, by }, corner, wide, wraps } = pile, thick = pile.high[i]!, u = Math.min(i * STEP, wide), off = wraps ? Math.max(0, corner - Math.min(u, wide - u)) : 0;
    return box.y + (off ? corner - Math.sqrt((corner + thick) ** 2 - off * off) : this.#base(pile, u) - thick) * by;
  }

  /** Everything that can have something on it has a pile, as long as it is there. */
  look(ledges: Iterable<Ledge>) {
    const there = new Set(ledges);
    for (const ledge of this.all.keys()) if (!there.has(ledge)) this.all.delete(ledge);
    for (const ledge of there) {
      const wide = ledge.own?.width ?? 0;
      if (wide < 16) continue;
      const count = Math.ceil(wide / STEP) + 1;
      let pile = this.all.get(ledge);
      if (!pile) this.all.set(ledge, (pile = { ledge, wide, corner: 0, high: new Float32Array(count), room: new Float32Array(count), asked: -1, seen: this.air.now, off: 0, wraps: false }));
      pile.corner = Math.min(ledge.corner / (ledge.by || 1), wide / 2, (ledge.own?.height ?? 0) / 2);
      if (pile.high.length !== count) { const old = pile.high; pile.high = Float32Array.from({ length: count }, (_, i) => old[Math.round((i / (count - 1)) * (old.length - 1))] ?? 0); pile.room = new Float32Array(count); pile.asked = -1; }
      // Glass that changes its own size shakes some off. Lifted, pressed or scrolled it keeps all of it.
      const grown = Math.abs(wide - pile.wide);
      pile.wide = wide;
      if (pile.wraps !== this.wraps) { pile.wraps = this.wraps; pile.asked = -1; }
      if (grown > 0.5) for (let i = 0; i < count; i++) this.#takes(pile, i, pile.high[i]! * clamp(grown / 48, 0.03, 0.6), between(-14, 14, this.chance), -10);
      if (pile.asked < 0 || this.air.now - pile.asked > HOLDS) { pile.asked = this.air.now; this.#ask(pile); }
    }
  }
  /**
   * The highest it can lie in each place. In still air long drifts with smaller ones on them, all of them wandering, so it never comes to rest as one mound. It ends as round as a drop does, a little way down the corner.
   * Wind smooths them into one long slope that is highest on the side it blows to, and there it goes further round the corner.
   */
  #ask(pile: Pile) {
    const { ledge: { seed }, corner, wide, room } = pile, { lean, now: t } = this.air, blows = clamp(Math.abs(lean) * 1.3), way = Math.sign(lean) || 1, most = this.tallest(pile);
    for (let i = 0; i < room.length; i++) {
      const u = Math.min(i * STEP, wide), side = (u / wide) * 2 - 1, lee = clamp(side * lean * 1.6), along = side * way * 0.5 + 0.5;
      const long = noise(u / 58 + seed * 7 + t * 0.012, t * 0.016 + seed), short = noise(u / 19 - seed * 3 - t * 0.02, t * 0.03);
      const still = 0.14 + 0.64 * clamp((long - 0.15) / 0.7) ** 1.2 + 0.22 * short, blown = 0.14 + 0.78 * along ** 1.6 + 0.16 * (noise(u / 90 + seed * 7 - t * 0.05, seed) - 0.3);
      const here = most * clamp(still + (blown - still) * blows), starts = corner * (0.13 - 0.08 * lee), end = clamp((Math.min(u, wide - u) - starts) / ((5 + 0.45 * corner + 0.5 * here) * (1 - 0.55 * Math.max(0, lee))));
      if (!pile.wraps) { room[i] = here * (end * (2 - end)) ** 0.85; continue; }
      const near = Math.min(u, wide - u), turned = near < corner ? Math.asin((corner - near) / corner) : 0, to = clamp((u < wide / 2 ? -1 : 1) * lean * 1.6, -1, 1);
      // On a corner it holds a good way down, and past the side where the wind leaves it. There it is no thicker than is seen of it.
      const holds = clamp((1.5 + 0.45 * to - turned) / 0.95);
      room[i] = Math.min(here * holds * holds * (3 - 2 * holds) * (1 + 0.4 * to * Math.sin(turned)), 9 + 3 * near);
    }
  }

  /** What one can come down on right now. */
  open(width: number, height: number) { return this.builds ? [...this.all.values()].filter(({ ledge: { dry, box } }) => !dry && box.y > 0 && box.y < height && box.x < width && box.x + box.width > 0) : []; }
  /** Whether it came down on something between where it was and where it is, and stays there. */
  lands(piece: Piece, x: number, y: number, open: Pile[]) {
    for (const pile of open) {
      const { box, by } = pile.ledge, last = pile.high.length - 1;
      if (piece.x < box.x || piece.x > box.x + box.width || piece.y < box.y - 60 * by || y > box.y + 30 * by || pile === piece.past && (!piece.loose || piece.age < 0.25)) continue;
      const i = Math.min(last, Math.round((piece.x - box.x) / by / STEP)), was = clamp(Math.round((x - box.x) / by / STEP), 0, last);
      if (piece.y < this.#top(pile, i) || y > this.#top(pile, was) + 4) continue;
      // Some pass in front, or what stands lower down the page would never get any.
      if (!piece.loose && this.chance() < 0.35) { piece.past = pile; continue; }
      this.#lie(pile, i, piece.holds);
      return true;
    }
    return false;
  }
  /** As much as is in it is added there, spread over a few px. */
  #lie({ high, room, corner, wraps, wide: across }: Pile, at: number, holds: number) {
    const wide = (this.lies.spreads / STEP) ** 2, far = Math.ceil(2 * Math.sqrt(wide)), last = high.length - 1;
    let all = 0;
    for (let i = -far; i <= far; i++) all += Math.exp(-(i * i) / wide);
    for (let i = Math.max(-far, -at); i <= Math.min(far, last - at); i++) {
      // Round a corner it catches what drifts past its side as well.
      const to = at + i, off = wraps && corner ? clamp((corner - Math.min(to * STEP, Math.max(0, across - to * STEP))) / corner) : 0;
      // The higher it lies the less of it holds, and never the same everywhere.
      high[to]! += 1.5 * (1 + off * off) * (this.builds / 0.6) ** 0.5 * (holds / STEP) * (Math.exp(-(i * i) / wide) / all) * clamp(1.25 * (1 - high[to]! / Math.max(0.01, room[to]!)));
    }
  }

  /** Something went past here, this fast, and brushes so much of it off, with 1 the usual. */
  brush(x: number, y: number, vx: number, much: number) {
    if (much) for (const pile of this.all.values()) {
      const { high, ledge: { box, by, held } } = pile, wide = 14 + 12 * much, v = (y - box.y) / by, u = (x - box.x) / by;
      if (held || u < -wide || u > pile.wide + wide || v < -60 || v > 26) continue;
      for (let i = 0; i < high.length; i++) {
        const far = Math.abs(i * STEP - u) / wide, lies = high[i]!;
        if (far >= 1 || lies < 0.6 || v < -lies - 14) continue;
        this.#takes(pile, i, lies * Math.min(1, 0.7 * much) * (1 - far), clamp(vx, -900, 900) * between(0.12, 0.45, this.chance) * (0.5 + much / 2), -between(20, 150, this.chance));
      }
    }
  }
  /** So much of the height there comes loose, into the air. It is all still there, in as many pieces as can be seen. */
  #takes(pile: Pile, i: number, much: number, vx: number, vy: number) {
    pile.high[i]! -= much; pile.off += much * STEP;
    if (pile.off < 20) return;
    const { box, by } = pile.ledge, many = Math.min(3, Math.floor(pile.off / 20)), holds = pile.off / many, { chance } = this;
    pile.off = 0;
    for (let k = 0; k < many; k++) this.gives({ x: box.x + i * STEP * by, y: this.#top(pile, i) - 1.5 * by, vx: vx + between(-25, 25, chance), vy: vy * between(0.5, 1, chance), holds, past: pile });
  }

  step(dt: number, width: number, height: number) { for (const pile of this.all.values()) this.#rest(pile, dt, width, height); }
  /** Dust comes up in puffs, a patch at a time as a gust passes over it, and most of all where the pile ends and the wind goes on. */
  #smoke(pile: Pile, dt: number) {
    const { high, ledge: { box, by }, wide } = pile, { air, chance } = this, last = high.length - 1;
    for (let tries = dt * 20 * Math.max(0.4, wide / 200); tries > 0 && chance() < tries; tries--) {
      const edge = chance() < 0.4, some = chance() * last, wind = air.at(box.x + some * STEP * by, box.y).x, lifts = air.lifts(wind);
      const at = edge ? (wind > 0 ? last - 1 - chance() * 9 : 1 + chance() * 9) : some, lies = high[Math.round(clamp(at, 0, last))]!;
      if (chance() > lifts * clamp((lies - 0.6) / 3)) continue;
      const up = between(2, 8 + 34 * lifts, chance), goes = between(0.45, 0.85, chance), many = 6 + Math.floor(chance() * (5 + 7 * lifts));
      for (let k = 0; k < many; k++) {
        // One or two wisps, and the grains that glitter in them.
        const wisp = k < 1 + 1.6 * lifts * chance(), i = Math.round(clamp(at + between(-6, 6, chance), 0, last));
        this.smokes({
          x: box.x + i * STEP * by, y: this.#top(pile, i) - between(-0.5, wisp ? 2 : 4, chance), vx: wind * goes * (wisp ? 1 : between(0.6, 1.4, chance)), vy: -up * between(0.5, 1.2, chance),
          r: wisp ? between(3, 5 + 4 * lifts, chance) : between(0.35, 0.8, chance), age: 0, lasts: between(0.8, 2.3, chance) * (1 - 0.25 * lifts), much: between(0.5, 1, chance), seed: chance(),
        });
      }
    }
  }
  /** What becomes of it: it melts, the wind takes it along, and it slides where it is too steep. */
  #rest(pile: Pile, dt: number, width: number, height: number) {
    const { high, room, ledge, wide } = pile, { box } = ledge, { air, chance, lies: { steep: angle, melts, rounds, dust } } = this, last = high.length - 1;
    // Half a screen away is still near: a finger brings that into sight before anybody hears of it.
    if (!(box.y > -height / 2 && box.y < height * 1.5 && box.x < width * 1.5 && box.x + box.width > -width / 2)) return;
    const away = air.now - pile.seen, shows = box.y > 0 && box.y < height && box.x < width && box.x + box.width > 0, unseen = away > 1 ? away : shows ? 0 : dt;
    pile.seen = air.now;
    // Out of sight it came down too, as much as there did on average.
    if (unseen && this.falls && !ledge.dry) { const come = 1 - Math.exp((-unseen * this.falls) / 25); for (let i = 0; i <= last; i++) high[i]! += Math.max(0, room[i]! - high[i]!) * come; }
    if (ledge.held) return;
    // It goes sooner in some places than in others, so in patches. More than can lie goes soon, and nothing stays where nothing holds.
    const warm = (melts[0] + (melts[1] - melts[0]) * (1 - clamp(this.falls / 0.15))) * Math.max(dt, away);
    let any = false;
    for (let i = 0; i <= last; i++) {
      const lies = high[i]!;
      if (!lies) continue;
      const more = lies - room[i]!, left = lies - warm * (0.4 + 1.2 * noise(i * 0.11, ledge.seed * 5)) - (more > 0 ? Math.min(more, dt * (room[i] ? 1.5 + more * 0.9 : 12)) : 0);
      high[i] = Math.max(0, left); any ||= left > 0;
    }
    if (!any) return;

    const wind = air.at(box.x + box.width / 2, box.y).x, way = Math.sign(wind) || 1, force = dust * air.force(wind);
    if (force > 0) for (let k = 0; k <= last; k++) {
      // Against the wind, so nothing is taken along twice in one go.
      const i = way > 0 ? last - k : k, lies = high[i]!, to = i + way, before = high[i - way] ?? lies - 3;
      if (lies < 0.15) continue;
      // The side the wind is on and the crest give. The lee is sheltered: what is blown there stays, and heaps up over the corner.
      const shelter = clamp(((way > 0 ? i : last - i) / last - 0.5) / 0.4), gives = 1 - 0.98 * shelter * shelter * (3 - 2 * shelter);
      // What lies low holds on: ice, and out of the wind.
      const goes = Math.min(lies * 0.5, dt * force * 12 * gives * clamp(0.35 + (lies - before) * 0.5, 0.04, 1.6) * clamp((lies - 2.5) / 5) * (0.8 + 0.4 * noise(i * 0.06 - way * air.now * 1.4, ledge.seed))), flies = goes * (0.02 + 0.03 * force);
      high[i]! -= goes;
      if (to >= 0 && to <= last) high[to]! += goes - flies;
    }
    if (dust) this.#smoke(pile, dt * dust);
    // The air turns round behind a corner, and leaves there what it carried past.
    const { lean } = air, caught = pile.wraps ? dt * 0.35 * Math.abs(lean) * Math.min(1, this.falls * 2) : 0;
    if (caught) for (let k = 0, count = Math.min(last / 2, Math.max(4, (pile.corner * 1.3) / STEP)); k < count; k++) { const i = lean > 0 ? last - k : k; high[i]! += Math.max(0, room[i]! - high[i]!) * caught; }

    // Too steep, and it slides down that way. It goes by how thick it lies, so it follows a corner round, and holds on to itself at its very end.
    for (let round = 0; round < 2; round++) for (let i = 0; i < last; i++) {
      const steep = high[i]! - high[i + 1]!, over = Math.abs(steep) - angle * STEP;
      if (over > 0 && room[i] && room[i + 1] && Math.abs(room[i]! - room[i + 1]!) < angle * STEP) { const by = Math.sign(steep) * over * 0.25; high[i]! -= by; high[i + 1]! += by; }
    }
    // It rounds off with time, and sooner where the wind works on it, so a drift is long and not a row of peaks.
    const much = Math.min(0.45, dt * (rounds + 20 * force));
    for (let i = 1, was = high[0]!; i < last; i++) { const now = high[i]!; if (room[i - 1] && room[i + 1]) high[i] = now + ((was + high[i + 1]!) / 2 - now) * much; was = now; }
    // Now and then a lump gets too heavy and comes down.
    if (chance() < dt * 0.012 * (wide / 200)) { const at = Math.floor(chance() * last); if (high[at]! > this.tallest(pile) * 0.6) for (let i = Math.max(0, at - 5); i <= Math.min(last, at + 5); i++) this.#takes(pile, i, high[i]! * 0.55 * (1 - Math.abs(i - at) / 6), between(-12, 12, chance), 5); }
  }
}
