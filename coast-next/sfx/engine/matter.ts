/**
 * What an effect is made of. The parts in this folder know nothing of snow: a `Matter` says how one thing falls and lies, a `Look` how it is drawn, and the two together are an effect.
 */
export type Chance = () => number;

/** One piece in the air. `holds` is how much is in it, as an area. `loose`: it lay somewhere, and was blown or brushed off. */
export type Piece = { x: number; y: number; vx: number; vy: number; depth: number; r: number; turn: number; sway: number; age: number; here: number; holds: number; loose: boolean; past?: Pile };
/** What the wind lifts off a pile, as fine as smoke. It is gone in the air, and spreads as it goes. */
export type Dust = { x: number; y: number; vx: number; vy: number; r: number; age: number; lasts: number; much: number; seed: number };
/** What lies on one thing, in px of its own: lifted or pressed, it is the same thing with the same on it. `room` is the most that can lie in each place right now. With `wraps` the height is how thick it lies round a corner, straight out from it. */
export type Pile = { ledge: import('../../../coastal/effects/weather').Ledge; wide: number; corner: number; high: Float32Array; room: Float32Array; asked: number; seen: number; off: number; wraps: boolean };

/** What can be set on any effect. The amounts are 0 to 100, but for the speed. */
export type Settings = {
  /** How much of it falls. */
  falls: number;
  /** How much of it stays lying, and how high that can get. */
  builds: number;
  /** See `Air`. */
  speed: number; strength: number;
  /** How much a pointer stirs what falls. */
  stirs: number;
  /** How much of what lies it brushes off. */
  brushes: number;
  /** Whether it gathers round corners too, as far down as it holds: all the way on the side the wind blows it to, and less where the wind comes from. */
  wraps?: boolean;
};

/** How it lies. */
export type Lies = {
  /** The highest it gets with all of it set, in px. */
  tallest: number;
  /** How steep before it slides, as height over width. */
  steep: number;
  /** How far one piece spreads where it lands, in px. */
  spreads: number;
  /** How soon it rounds off by itself. */
  rounds: number;
  /** What goes by itself, in px a second: while more comes down, and when no more does. */
  melts: [number, number];
  /** How much finer than itself it is blown about, 0 for not at all. */
  dust: number;
  /** How large a piece is that comes loose from it. */
  loose: (chance: Chance) => number;
};
export type Matter = {
  /** How many at once on a million px with all of it set. */
  many: number;
  /** How many of them are far away and how many near, as shares. The rest is as far away as the page: only that is sharp, and only that lands. */
  far: number; near: number;
  size: (depth: number, chance: Chance) => number;
  holds: (r: number) => number;
  /** How fast it comes down by itself, in px a second. */
  falls: (piece: Piece) => number;
  /** How far it swings on its way, in px a second, and how soon it gives in to the air. */
  swings: number; light: number;
  /** Leave it out for something that never lies. */
  lies?: Lies;
};

/** Three depths, as through a lens. Further than `FAR` it falls behind everything on the page, nearer than `NEAR` in front of it. */
export const FAR = 0.35, NEAR = 0.8;
/** The height of a pile is known every so many px along. */
export const STEP = 3;
