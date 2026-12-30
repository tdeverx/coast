import { describe, expect, test } from 'bun:test';
import { makeLedge } from '../../../coastal/effects/weather';
import { Falls } from './falls';
import type { Matter, Settings } from './matter';
import { between } from './noise';

/** Something that is not snow: few, large and light, it lies thin and stays where it lies, and never turns to dust. */
const leaves: Matter = {
  many: 90, far: 0.3, near: 0.1, size: (depth, chance) => between(5, 9, chance) * (0.5 + depth), holds: () => 40, falls: ({ depth }) => 40 + 30 * depth, swings: 60, light: 1,
  lies: { tallest: 12, steep: 2, spreads: 6, rounds: 0, melts: [0, 0], dust: 0, loose: (chance) => between(5, 9, chance) },
};
const set: Settings = { falls: 100, builds: 100, speed: 0, strength: 0, stirs: 50, brushes: 50 };
const chances = (seed = 11) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
function run(matter: Matter, seconds: number, now: Partial<Settings> = {}, falls = new Falls(matter, set, chances())) {
  falls.width = 1200; falls.height = 800; falls.set = { ...set, ...now };
  if (!falls.ledges.size) { const ledge = makeLedge(1, 0, 3); ledge.corner = 20; falls.place(ledge, { x: 200, y: 400, width: 600, height: 200 }); falls.ledges.set(1, ledge); }
  for (let t = 0; t < seconds; t += 1 / 40) falls.step(1 / 40);
  const high = [...(falls.piles?.all.values() ?? [])][0]?.high ?? new Float32Array(1);
  return { falls, mean: high.reduce((a, b) => a + b, 0) / high.length, most: Math.max(...high) };
}

describe('the parts, with something that is not snow', () => {
  test('it falls and lies by its own numbers', () => { const { falls, mean, most } = run(leaves, 60); expect(falls.pieces.length).toBeLessThan(120); expect(mean).toBeGreaterThan(0.5); expect(most).toBeLessThan(14); });
  test('what does not melt stays', () => { const one = run(leaves, 60, { builds: 100 }), before = one.mean; expect(run(leaves, 30, { falls: 0 }, one.falls).mean).toBeGreaterThan(before * 0.6); });
  test('what is no dust is not blown to dust', () => expect(run(leaves, 30, { speed: 100, strength: 100 }).falls.dust.length).toBe(0));
  test('what never lies passes everything', () => { const { lies, ...rain } = leaves; const { falls } = run(rain, 20); expect(lies).toBeDefined(); expect(falls.piles).toBeUndefined(); expect(falls.pieces.length).toBeGreaterThan(50); falls.stir(400, 400, 500, 0); });
});
