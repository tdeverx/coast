import { expect, test } from 'bun:test';
import { APART, boltOf, lightOf, LASTS, Storm, STRETCH } from './storm';

let seed = 1;
const chance = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const storm = (set: Partial<Storm> = {}) => { const it = new Storm(chance); Object.assign(it, { width: 1440, height: 900, clouds: 0.65, ...set }); it.come(true); return it; };

test('it never flashes fast, however it is set', () => {
  const it = storm({ often: 1, bright: 1 }), swells: number[] = [];
  let before = 0, low = 0, up = false;
  for (let t = 0; t < 600; t += 1 / 60) {
    it.step(1 / 60);
    const light = Math.max(0, ...it.strikes.map(lightOf));
    // A flash is a rise by a tenth or more after it had gone down.
    if (light < before) { up = false; low = light; } else if (!up && light - low > 0.1) { up = true; swells.push(t); }
    before = light;
  }
  expect(swells.length).toBeGreaterThan(50);
  for (let i = 2; i < swells.length; i++) expect(swells[i]! - swells[i - 2]!).toBeGreaterThan(1);
});
test('strikes keep apart, and some are only light in the clouds', () => {
  const it = storm({ often: 1 }), all = new Set<object>(), when: number[] = []; let seen = 0;
  for (let t = 0; t < 400; t += 1 / 60) { it.step(1 / 60); for (const strike of it.strikes) if (!all.has(strike)) { all.add(strike); when.push(t); seen += Number(!!strike.bolt); } }
  for (let i = 1; i < when.length; i++) expect(when[i]! - when[i - 1]!).toBeGreaterThan(APART - 0.05);
  expect(seen).toBeGreaterThan(0.3 * all.size); expect(seen).toBeLessThan(0.85 * all.size);
});
test('no two bolts are the same, and none is too much to draw', () => {
  const bolts = Array.from({ length: 200 }, () => boltOf({ x: 700, y: 100 }, { x: 650, y: 900 }, chance));
  expect(new Set(bolts.map((bolt) => bolt.join())).size).toBe(200);
  for (const bolt of bolts) { expect(bolt.every(Number.isFinite)).toBe(true); expect(bolt.length / STRETCH).toBeLessThan(700); }
});
test('it comes up, and is gone after the last light', () => {
  const it = storm(); expect(it.here).toBe(0);
  for (let i = 0; i < 300; i++) it.step(1 / 60);
  expect(it.here).toBe(1); it.strike(); it.come(false); it.step(1 / 60); expect(it.gone).toBe(false);
  for (let i = 0; i < 60 * (LASTS + 2); i++) it.step(1 / 60);
  expect(it.gone).toBe(true);
});
test('without any it never strikes', () => { const it = storm({ often: 0 }); for (let i = 0; i < 6000; i++) it.step(1 / 60); expect(it.strikes.length).toBe(0); });
