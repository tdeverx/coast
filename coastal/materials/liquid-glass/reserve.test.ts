import { expect, test } from 'bun:test';
import { onlyHeld } from './vendor/scene/reserve';

const held = { options: { body: false, labelsInGlass: false }, layers: { size: 0 }, sentShapes: [] };
test('a lens kept for a finger is no reason to draw, until it comes up, and once more after it has gone', () => {
  expect(onlyHeld([])).toBe(true); expect(onlyHeld([held, { ...held, sentShapes: null }])).toBe(true);
  expect(onlyHeld([held, { ...held, layers: { size: 1 } }])).toBe(false); expect(onlyHeld([{ ...held, sentShapes: ['lens'] }])).toBe(false);
});
test('anything of glass on the screen is drawn, and a body that the page draws itself is not', () => {
  expect(onlyHeld([held, { ...held, options: { ...held.options, body: true } }])).toBe(false); expect(onlyHeld([{ ...held, options: { ...held.options, labelsInGlass: true } }])).toBe(false);
  expect(onlyHeld([{ ...held, options: { ...held.options, body: true, unshown: () => 1 }, sentShapes: ['body'] }])).toBe(true);
});
