import { describe, expect, mock, test } from 'bun:test';
import type { Have } from './rules';
// Only the build knows where the pictures are.
mock.module('./art', () => ({ art: (file: string) => file, maybe: () => undefined }));
const { agrees, draw, everything, full, fusable, fuse, give, known, many, price, ransom, season } = await import('./rules');
const { cardOf, showOf, shows } = await import('./shows');

const seen = { saltglass: 5, kestrel: 5, amber: 0 };
/** The same every time, and spread evenly. */
const chance = (from = 7) => () => { from = (from * 16807) % 2147483647; return from / 2147483647; };

test('a pack is cheapest right after an episode and dearest for what you never started', () => {
  expect(['saltglass', 'kestrel', 'amber', everything].map((id) => price(id, seen).coins)).toEqual([4, 5, 8, 4]);
  expect(price('saltglass', seen, 'saltglass').coins).toBe(2);
});
describe('a pack', () => {
  const dice = chance(), packs = Array.from({ length: 300 }, () => draw('saltglass', seen, dice));
  test('has three different cards of its show', () => { for (const { cards } of packs) { expect(new Set(cards.map(({ card }) => card)).size).toBe(3); expect(cards.every(({ card }) => cardOf(card).show === 'saltglass')).toBe(true); } });
  test('gives the legendary one least often, but gives it', () => { const often = (id: string) => packs.filter(({ cards }) => cards.some(({ card }) => card === id)).length; expect(often('great-lens')).toBeGreaterThan(0); expect(often('great-lens')).toBeLessThan(often('low-water') / 3); });
  test('never gives away the sticker with the name of the show', () => { expect(packs.some(({ sticker }) => sticker === 'saltglass')).toBe(false); });
  test('of everything leaves out what you never started', () => { const dice = chance(3); for (let i = 0; i < 100; i++) expect(draw(everything, seen, dice).cards.some(({ card }) => cardOf(card).show === 'amber')).toBe(false); });
});
test('a season pack has five cards, a holo one, and the legendary one last', () => {
  const dice = chance(11);
  for (let i = 0; i < 50; i++) { const { cards } = season('amber', {}, dice); expect(new Set(cards.map(({ card }) => card)).size).toBe(5); expect(cards.at(-1)).toEqual({ card: 'amber', tier: 3 }); expect(cards.some(({ tier }) => tier === 2)).toBe(true); }
});
test('two the same make one better one, and the best one goes no further', () => {
  let have: Have = give({}, 'lamp', 0, 2);
  expect(fusable(have, 'lamp')).toBe(0); have = fuse(have, 'lamp', 0);
  expect(have.lamp).toEqual([0, 1, 0, 0]); expect(fusable(have, 'lamp')).toBe(-1); expect(fusable(give({}, 'lamp', 3, 2), 'lamp')).toBe(-1); expect(many(have, 'lamp')).toBe(1);
});
test('a card is face down until its episode was seen', () => { expect(known(seen, 'keepers-stairs')).toBe(true); expect(known(seen, 'black-rock')).toBe(false); expect(known(seen, 'great-lens')).toBe(true); expect(known(seen, 'amber')).toBe(false); });
test('a friend turns down what is worth less, unless they are missing it and it is as rare', () => {
  const common = { card: 'low-water', tier: 0 }, better = { card: 'fog-signal', tier: 1 }, rare = { card: 'lamp', tier: 0 };
  expect(agrees(better, common, {})).toBe(true); expect(agrees(common, rare, {})).toBe(false); expect(agrees(common, better, {})).toBe(true); expect(agrees(common, better, give({}, 'low-water', 0))).toBe(false);
});
test('a streak costs more every day you wait, and more when it was longer', () => { const short = ransom(12), long = ransom(48); expect(short).toEqual([...short].sort((a, b) => a - b)); expect(long.every((coins, i) => coins > short[i]!)).toBe(true); });
test('a deck is full with every card, whatever its finish', () => { let have: Have = {}; for (const { id } of showOf('kestrel').cards.slice(1)) have = give(have, id, 0); expect(full(have, 'kestrel')).toBe(false); expect(full(give(have, 'arrival', 2), 'kestrel')).toBe(true); expect(shows).toHaveLength(3); });
