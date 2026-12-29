import { expect, test } from 'bun:test';
import { Fog } from './fog';

const fog = () => { const it = new Fog(); Object.assign(it, { width: 1440, height: 900, strength: 0.65 }); it.come(true); return it; };
const run = (it: Fog, seconds: number) => { for (let t = 0; t < seconds; t += 1 / 60) it.step(1 / 60); };

test('it rolls in, and thins out until nothing is left', () => {
  const it = fog();
  expect(it.gone).toBe(false); expect(it.here).toBe(0);
  run(it, 3); expect(it.here).toBe(1);
  it.come(false); run(it, 1); expect(it.here).toBeGreaterThan(0); expect(it.gone).toBe(false);
  run(it, 2); expect(it.gone).toBe(true);
});
test('it turns after a push for a while and then sleeps, and what comes between two pictures is one push', () => {
  const it = fog();
  it.stir(100, 100, 100, 101, 0, 5); expect(it.stirred).toBe(false); expect(it.pushed()).toBeUndefined();
  it.stir(100, 100, 120, 100, 600, 0); it.stir(120, 100, 150, 110, 5000, 300);
  expect(it.stirred).toBe(true);
  expect(it.pushed()).toMatchObject({ fromX: 100, fromY: 100, x: 150, y: 110, vx: 1300 });
  expect(it.pushed()).toBeUndefined();
  run(it, 20); expect(it.stirred).toBe(false);
});
test('wind takes it along, either way, and heavy air keeps it down', () => {
  const [left, right] = [fog(), fog()];
  left.wind = -100; right.wind = 100; run(left, 2); run(right, 2);
  expect(left.drift).toBeLessThan(-50); expect(right.drift).toBeGreaterThan(50);
  const low = fog(); low.gravity = 2; expect(low.rises).toBeLessThan(fog().rises);
});
test('without a colour it has the usual one', () => { const it = fog(); it.colours = []; expect(it.inks).toEqual(['silver']); });
