/** How something light goes up through the picture: it is shot out, the air brakes it, and from there on it floats and sways. */
export type Riser = { x: number; y: number; up: number; age: number; side: number; sway: number; turn: number };

/** Speeds in screens per second, so it takes as long on a phone as on a large screen. Times in seconds. */
const SHOT = 1.5, FLOATS = 0.13, BRAKES = 4.2, SWAYS = 18, TURNS = 0.42;
export const LIVES = 3.4;
/** How long it takes to come and to go. */
const COMES = 0.22, GOES = 0.9;

/** `chance` gives numbers from 0 to 1, so that no two take the same way. */
export const riser = (chance: () => number = Math.random): Riser => ({
  x: 0, y: 0, age: 0, up: SHOT * (0.8 + 0.4 * chance()), side: (chance() - 0.5) * 150, sway: 0.6 + 0.8 * chance(), turn: chance() * Math.PI * 2,
});

/** Moves it on by `dt` seconds, on a screen this high. Says whether it is still there. */
export function rise(one: Riser, dt: number, high: number) {
  one.age += dt;
  // Worked out exactly, so a slow computer shows the same way with fewer pictures.
  const braked = Math.exp(-BRAKES * dt), before = one.up;
  one.up = FLOATS + (before - FLOATS) * braked;
  one.y -= (FLOATS * dt + ((before - FLOATS) * (1 - braked)) / BRAKES) * high;
  const out = 1 - Math.exp(-BRAKES * 0.4 * one.age);
  one.x = one.side * out + SWAYS * out * (Math.sin(one.turn + one.age * TURNS * one.sway * Math.PI * 2) - Math.sin(one.turn));
  return one.age < LIVES;
}

const smooth = (value: number) => { const t = Math.min(1, Math.max(0, value)); return t * t * (3 - 2 * t); };
/** How much of it there is, from 0 to 1, and how sharp it is: it leaves out of focus, like everything else. */
export const shareOf = ({ age }: Riser) => ({ there: smooth(age / COMES), sharp: smooth((LIVES - age) / GOES) });
