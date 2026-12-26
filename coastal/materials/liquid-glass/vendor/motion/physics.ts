/**
 * Coast: the one physics of glass, and its two presets. A preset is only a character: springs and distances. What a force does
 * with it is worked out here, once: a finger or a thread `pull`s it out of its place, `let go` it springs back with the speed
 * it has, and a `push` adds a speed. A drag, a split, a join and glass that travels over choices all go through this.
 */
import { clamp } from "../core/geometry";
import { createSpring, saveSprings, springSet, springTo, stepSpring, type SpringParams } from "../core/spring";

export interface Character {
  /** While something holds it out of its place. */
  readonly hold: SpringParams;
  /** Once that lets go. */
  readonly release: SpringParams;
  /** How much force it takes: the larger, the less it gives. */
  readonly stiff: number;
  /** The most it grows or moves, in px. */
  readonly far: number;
  /** Bounds of a stretch, as a share of its size. */
  readonly least: number;
  readonly most: number;
}

interface Preset {
  readonly small: Character;
  readonly large: Character;
  /** Shorter than this it is all as `small`, and gives way this easily. */
  readonly compact?: { readonly under: number; readonly stiff: number };
  /** THE place for a rule about size: from 0, all as `small`, to 1, all as `large`. */
  grown(width: number, height: number): { springs: number; distances: number };
}

/** Glass that stays in its place: buttons, rows, the pill, the bar under a segment. It gives where it is pulled. */
export const touch: Preset = {
  small: { hold: { response: 0.262, dampingRatio: 0.625 }, release: { response: 0.4, dampingRatio: 0.375 }, stiff: 6000, far: 16, least: 0, most: Infinity },
  large: { hold: { response: 0.314, dampingRatio: 0.625 }, release: { response: 0.36, dampingRatio: 0.6 }, stiff: 24000, far: 4, least: 0, most: Infinity },
  compact: { under: 120, stiff: 2000 },
  grown: (width, height) => ({ springs: clamp((Math.max(width, height) - 44) / 116, 0, 1), distances: clamp((Math.min(width, height) - 44) / 116, 0, 1) }),
};

/** Clear glass that travels over something: segments, switches, sliders. It gives as it speeds up and slows down. */
export const jelly: Preset = {
  small: { hold: { response: 0.444, dampingRatio: 0.56 }, release: { response: 0.444, dampingRatio: 0.56 }, stiff: 2000, far: 10, least: 0.9, most: 1.1 },
  large: { hold: { response: 0.5, dampingRatio: 0.9 }, release: { response: 0.5, dampingRatio: 0.9 }, stiff: 2500, far: 100, least: 0.75, most: 1.15 },
  grown(width, height) {
    const share = clamp((Math.min(width, height) - 37) / 33, 0, 1);
    return { springs: share, distances: share };
  },
};

/** What a preset is like at a size. */
export function characterOf({ small, large, compact, grown }: Preset, width: number, height: number): Character {
  if (compact && Math.max(width, height) < compact.under) return { ...small, stiff: compact.stiff };
  const { springs, distances } = grown(width, height);
  const mix = (a: number, b: number, share: number) => (a === b ? a : a + (b - a) * share);
  const spring = (a: SpringParams, b: SpringParams) => ({ response: mix(a.response, b.response, springs), dampingRatio: mix(a.dampingRatio, b.dampingRatio, springs) });
  return {
    hold: spring(small.hold, large.hold),
    release: spring(small.release, large.release),
    stiff: mix(small.stiff, large.stiff, distances),
    far: mix(small.far, large.far, distances),
    least: mix(small.least, large.least, distances),
    most: mix(small.most, large.most, distances),
  };
}

/** The fastest a push makes it, in px per second: it then goes no further than `far`. */
export const fastest = ({ far, release }: Character) => (far * 2 * Math.PI) / release.response;

/**
 * How much faster something goes back than its spring alone would take it, per px it is out of its place, in 1 per second: the
 * harder it was pulled, the more. `force` is how far a hand went to take it there, in px, whoever did. From `LONG` px on it starts
 * back as fast as it would otherwise only be on its way through its place.
 */
const LONG = 160;
export const snaps = (force: number, { response }: SpringParams) => (Math.min(1, force / LONG) * 2 * Math.PI) / response;

/** How far a push of 1 px per second takes it before it turns round. A pull goes just as far, so a thread and a push of one speed are as strong. */
export function carries({ response, dampingRatio }: SpringParams) {
  const swing = Math.sqrt(1 - dampingRatio * dampingRatio);
  return (response / (2 * Math.PI)) * Math.exp((-dampingRatio / swing) * Math.acos(dampingRatio));
}

/**
 * How far what stands in glass stretches with it while the glass goes to another size: as much as the glass is larger or smaller than what is in
 * it, and never more than a press stretches it. Under a hand and in a bounce the glass takes its content along by itself.
 */
export function stretched(now: number, own: number, wide: number, high: number) {
  const most = characterOf(touch, wide, high).far / Math.max(1, wide, high);
  return own > 0 ? 1 + clamp((now - own) / own, -most, most) : 1;
}

/** Something that gives: a few numbers that each have a rest, and go back to it. */
export function createGive<K extends string>(rests: Record<K, number>) {
  const names = Object.keys(rests) as K[], springs = Object.fromEntries(names.map((name) => [name, createSpring(rests[name])])) as Record<K, ReturnType<typeof createSpring>>;
  const all = names.map((name) => springs[name]);
  return {
    springs,
    /** Out of its place or back into it. The speed it has goes along, whoever held it. */
    pull(to: Partial<Record<K, number>>, spring: SpringParams) {
      for (const name of names) {
        const next = to[name], one = springs[name];
        if (next === undefined) continue;
        // At rest there it stays at rest, and only knows what a push would make it swing on.
        if (one.target !== next || one.active) springTo(one, next, spring);
        else one.params = spring;
      }
    },
    /** Adds a speed, up to a limit. Several at once add up. */
    push(name: K, speed: number, limit: number) {
      springs[name].velocity = clamp(springs[name].velocity + speed, -limit, limit);
      springs[name].active = true;
    },
    step(dt: number) { for (const one of all) stepSpring(one, dt); },
    rest() { for (const name of names) springSet(springs[name], rests[name]); },
    save: () => saveSprings(all),
    get moving() { return all.some((one) => one.active); },
  };
}
