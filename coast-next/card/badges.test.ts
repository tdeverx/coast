import { expect, test } from 'bun:test';
import { corners } from '../../coastal/plain';
import { badges, badgesOf, hereOf, kinds, lineBadge, standard } from './badges';

const now = new Date(2026, 5, 1), says = (facts: Parameters<typeof badgesOf>[0]) => badgesOf(facts, now).map(({ label }) => label);

test('nothing to say is no badge', () => {
  expect(says({})).toEqual([]);
  expect(says({ left: 0, behind: 0, friends: [], match: 40, watched: false, comes: new Date(2026, 4, 1) })).toEqual([]);
});
test('each says what it knows', () => {
  expect(says({ request: 'coming', comes: new Date(2026, 6, 3), left: 95, rating: 4.5 })).toEqual(['On its way', '3 Jul', '1 hr 35 min left', '4.5']);
  expect(says({ comes: new Date(2027, 7, 9), behind: 3, match: 72 })).toEqual(['9 Aug 2027', '3 to go', '72%']);
  expect(says({ match: 80, friends: [{ name: 'June', art: '' }, { name: 'Sol', art: '' }, { name: 'Pip', art: '' }] })).toEqual(['For you', 'June, Sol and Pip']);
});
test('a kind of card only starts with badges it can have, each in one corner', () => {
  for (const { id: kind } of kinds) {
    const used = corners.flatMap((corner) => standard[kind][corner] ?? []);
    expect(new Set(used).size).toBe(used.length);
    for (const id of used) expect(badges.find((badge) => badge.id === id)!.on).toContain(kind);
  }
});
test('only what is in the library can be played', () => {
  expect([{}, { left: 24 }, { request: 'ready' as const }, { comes: new Date(2026, 4, 1) }].map((facts) => hereOf(facts, now))).toEqual([true, true, true, true]);
  expect([{ request: 'asked' as const }, { request: 'coming' as const }, { request: 'declined' as const }, { comes: new Date(2026, 6, 3) }].map((facts) => hereOf(facts, now))).toEqual([false, false, false, false]);
});
test('it is new for two weeks', () => {
  expect([new Date(2026, 4, 25), new Date(2026, 4, 1), new Date(2026, 5, 9)].map((added) => says({ added }))).toEqual([['New'], [], []]);
});
test('a line has room for one, and only for what is worth it there', () => {
  const says = (facts: Parameters<typeof badgesOf>[0]) => lineBadge(facts, now)?.label;
  expect([{ request: 'coming' as const, match: 90 }, { added: new Date(2026, 4, 30), match: 90 }, { match: 90, watched: true }, { match: 70, rating: 4, saved: true }, {}].map(says)).toEqual(['On its way', 'New', 'For you', undefined, undefined]);
});
