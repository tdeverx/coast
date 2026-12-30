import { describe, expect, test } from 'bun:test';
import { makeLedge } from '../../coastal/effects/weather';
import { Snow, STEP, usual, type Set } from './snow';

const chances = (seed = 7) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/** One card on a screen, in this much snow for so many seconds. */
function snowed(set: Partial<Set>, seconds: number, from?: Snow) {
  const snow = from ?? new Snow(chances());
  snow.width = 1200; snow.height = 800; snow.set = { ...usual, ...set };
  if (!from) { const ledge = makeLedge(1, 0, 3); ledge.corner = 20; snow.place(ledge, { x: 400, y: 400, width: 300, height: 200 }); snow.ledges.set(1, ledge); }
  for (let t = 0; t < seconds; t += 1 / 40) snow.step(1 / 40);
  const high = [...snow.drifts.values()][0]!.high, all = high.reduce((sum, one) => sum + one, 0), half = Math.floor(high.length / 2);
  return { snow, high, mean: all / high.length, most: Math.max(...high), left: high.slice(0, half).reduce((s, o) => s + o, 0), right: high.slice(-half).reduce((s, o) => s + o, 0) };
}

describe('snow', () => {
  test('none lies where none falls', () => expect(snowed({ falls: 0 }, 20).most).toBe(0));
  test('it comes from the flakes: more of them, higher sooner', () => { const few = snowed({ falls: 20 }, 30).mean, many = snowed({ falls: 100 }, 30).mean; expect(few).toBeGreaterThan(0); expect(many).toBeGreaterThan(2 * few); });
  test('how much builds up can be set, down to nothing', () => {
    expect(snowed({ builds: 0 }, 30).most).toBe(0);
    const low = snowed({ builds: 20, falls: 100 }, 150), high = snowed({ builds: 100, falls: 100 }, 150);
    expect(high.mean).toBeGreaterThan(2.5 * low.mean);
    expect(snowed({ builds: 20, falls: 100 }, 15, high.snow).mean).toBeLessThan(high.mean / 2);
  });
  test('it stays when it stops snowing', () => { const one = snowed({ speed: 0, strength: 0 }, 60), before = one.mean; const after = snowed({ speed: 0, strength: 0, falls: 0 }, 30, one.snow); expect(after.mean).toBeGreaterThan(before * 0.85); });
  test('wind drives what lies to the far side, and off', () => {
    const calm = snowed({ speed: 0, strength: 0, falls: 100 }, 60), before = calm.mean, blown = snowed({ speed: 70, strength: 80, falls: 0 }, 6, calm.snow);
    expect(blown.right).toBeGreaterThan(1.3 * blown.left); expect(blown.mean).toBeLessThan(before);
    const other = snowed({ speed: 0, strength: 0, falls: 100 }, 60), back = snowed({ speed: -70, strength: 80, falls: 0 }, 6, other.snow); expect(back.left).toBeGreaterThan(1.3 * back.right);
  });
  test('without strength the wind only slants what falls', () => {
    const calm = snowed({ speed: 0, strength: 0, falls: 100 }, 40), before = calm.mean; expect(snowed({ speed: 60, strength: 0, falls: 0 }, 8, calm.snow).mean).toBeGreaterThan(before * 0.95);
  });
  test('nothing is ever below nothing or not a number', () => { for (const speed of [-100, 100]) { const { high, snow } = snowed({ speed, strength: 100, falls: 100, builds: 100 }, 40); expect([...high].every((one) => one >= 0 && one < 80)).toBe(true); expect(snow.flakes.every(({ x, y }) => Number.isFinite(x + y))).toBe(true); expect(snow.flakes.length).toBeLessThan(1700); } });
  test('where it lies is as wide as the thing', () => expect(snowed({}, 1).high.length).toBe(Math.ceil(300 / STEP) + 1));
});
