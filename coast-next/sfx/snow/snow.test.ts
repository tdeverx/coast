import { describe, expect, test } from 'bun:test';
import { makeLedge } from '../../../coastal/effects/weather';
import { Falls } from '../engine/falls';
import { STEP, type Settings } from '../engine/matter';
import { snow as matter, usual } from './matter';

const chances = (seed = 7) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/** One card on a screen, in this much snow for so many seconds. */
function snowed(set: Partial<Settings>, seconds: number, from?: Falls) {
  const snow = from ?? new Falls(matter, usual, chances());
  snow.width = 1200; snow.height = 800; snow.set = { ...usual, ...set };
  if (!from) { const ledge = makeLedge(1, 0, 3); ledge.corner = 20; snow.place(ledge, { x: 400, y: 400, width: 300, height: 200 }); snow.ledges.set(1, ledge); }
  for (let t = 0; t < seconds; t += 1 / 40) snow.step(1 / 40);
  const high = [...snow.piles!.all.values()][0]!.high, all = high.reduce((sum, one) => sum + one, 0), half = Math.floor(high.length / 2);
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
  test('it melts when it stops snowing, in patches, till nothing is left', () => { const one = snowed({ speed: 0, strength: 0, falls: 100 }, 60), before = one.mean; const after = snowed({ speed: 0, strength: 0, falls: 0 }, 5, one.snow); expect(after.mean).toBeLessThan(before * 0.9); expect(after.mean).toBeGreaterThan(0.5); expect(snowed({ falls: 0 }, 60, one.snow).most).toBe(0); });
  test('it never comes to rest as one mound', () => {
    const { high, snow } = snowed({ speed: 0, strength: 0, falls: 100, builds: 100 }, 90), was = high.slice(), tops = [...high].filter((one, i) => i > 6 && i < high.length - 7 && one === Math.max(...high.slice(i - 6, i + 7))).length;
    expect(tops).toBeGreaterThan(2);
    const now = snowed({ speed: 0, strength: 0, falls: 100, builds: 100 }, 40, snow).high; expect(Math.max(...now.map((one, i) => Math.abs(one - was[i]!)))).toBeGreaterThan(3);
  });
  test('it stays under what cuts it off', () => { const { snow, most } = snowed({ falls: 100, builds: 100, speed: 0, strength: 0 }, 60); expect(most).toBeGreaterThan(15.5); snow.piles!.free.set(snow.ledges.get(1)!, 11); expect(snowed({ falls: 100, builds: 100, speed: 0, strength: 0 }, 30, snow).most).toBeLessThan(12); });
  test('a hand brushes off as much as is set, and stirs what falls apart from that', () => {
    const swept = (set: Partial<Settings>) => { const { snow, mean } = snowed({ speed: 0, strength: 0, falls: 100 }, 40); snow.set = { ...snow.set, ...set }; const fast = () => snow.pieces.reduce((sum, { vx }) => sum + Math.abs(vx), 0), before = fast(); for (let x = 400; x < 700; x += 15) snow.stir(x, 395, 600, 0); const after = fast(), high = [...snow.piles!.all.values()][0]!.high; return { left: high.reduce((a, b) => a + b, 0) / high.length / mean, stirred: after / before }; };
    expect(swept({ brushes: 0, stirs: 0 })).toEqual({ left: 1, stirred: 1 });
    const a = swept({ brushes: 20, stirs: 0 }).left, b = swept({ brushes: 100, stirs: 0 }).left; expect(a).toBeLessThan(1); expect(b).toBeLessThan(a);
    expect(swept({ brushes: 0, stirs: 100 })).toMatchObject({ left: 1 }); expect(swept({ brushes: 0, stirs: 100 }).stirred).toBeGreaterThan(1.2);
  });
  test('wind drives what lies to the far side, and off', () => {
    const calm = snowed({ speed: 0, strength: 0, falls: 100 }, 60), before = calm.mean, blown = snowed({ speed: 70, strength: 80, falls: 60 }, 12, calm.snow);
    expect(blown.right).toBeGreaterThan(1.15 * blown.left); expect(blown.mean).toBeLessThan(before);
    const other = snowed({ speed: 0, strength: 0, falls: 100 }, 60), back = snowed({ speed: -70, strength: 80, falls: 60 }, 12, other.snow); expect(back.left).toBeGreaterThan(1.15 * back.right);
  });
  test('without strength the wind only slants what falls', () => {
    const calm = snowed({ speed: 0, strength: 0, falls: 100 }, 40), before = calm.mean; expect(snowed({ speed: 60, strength: 0, falls: 100 }, 8, calm.snow).mean).toBeGreaterThan(before * 0.85);
  });
  test('nothing is ever below nothing or not a number', () => { for (const speed of [-100, 100]) { const { high, snow } = snowed({ speed, strength: 100, falls: 100, builds: 100 }, 40); expect([...high].every((one) => one >= 0 && one < 80)).toBe(true); expect(snow.pieces.every(({ x, y }) => Number.isFinite(x + y))).toBe(true); expect(snow.pieces.length).toBeLessThan(1700); } });
  test('what is just out of sight has snow on it before it comes into view', () => { const { snow } = snowed({ falls: 60 }, 1), ledge = snow.ledges.get(1)!; snow.place(ledge, { x: 400, y: 1000, width: 300, height: 200 }); expect(snowed({ falls: 60 }, 40, snow).mean).toBeGreaterThan(3); });
  test('round corners it lies further down, and most where the wind leaves it', () => {
    const ends = (set: Partial<Settings>) => { const { high } = [...snowed({ falls: 100, builds: 100, ...set }, 40).snow.piles!.all.values()][0]!; return [high[1]!, high[high.length - 2]!] as const; };
    const still = { speed: 0, strength: 0 }, plain = ends(still), round = ends({ ...still, wraps: true }), right = ends({ speed: 60, strength: 60, wraps: true }), left = ends({ speed: -60, strength: 60, wraps: true });
    expect(round[0] + round[1]).toBeGreaterThan(2 * (plain[0] + plain[1])); expect(right[1]).toBeGreaterThan(2 * right[0]); expect(left[0]).toBeGreaterThan(2 * left[1]);
  });
  test('a breeze has a little dust up, hard wind a lot, still air none', () => { const up = (speed: number, strength: number) => { const { snow } = snowed({ falls: 100, speed, strength }, 25); let all = 0; for (let i = 0; i < 200; i++) { snow.step(0.05); all += snow.dust.length; } return all; }; const breeze = up(20, 30); expect(up(0, 0)).toBe(0); expect(breeze).toBeGreaterThan(0); expect(up(100, 100)).toBeGreaterThan(breeze * 2); });
  test('set to nothing and back, it builds up again', () => { const { snow } = snowed({ builds: 0 }, 2); expect(snowed({ builds: 100, falls: 100 }, 30, snow).mean).toBeGreaterThan(4); });
  test('even the hardest wind leaves some in its lee', () => { const { high, right, left, mean } = snowed({ speed: 100, strength: 100, falls: 100, builds: 100 }, 50); expect(mean).toBeGreaterThan(4); expect(right).toBeGreaterThan(left); expect(high.length).toBeGreaterThan(9); });
  test('it ends round, and nothing hangs in the air past the corner', () => { const { high } = snowed({ speed: 0, strength: 0, falls: 100, builds: 100 }, 60); expect(high[0]).toBe(0); expect(high[2]!).toBeLessThan(high[6]!); });
  test('where it lies is as wide as the thing', () => expect(snowed({}, 1).high.length).toBe(Math.ceil(300 / STEP) + 1));
});
