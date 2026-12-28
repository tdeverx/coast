import { expect, test } from 'bun:test';
import { worldSays } from '../src/lib/worlds/model';
import { hereOf, named } from '../src/next/settings/backstage/worlds';

test('a world says how much of it is here, or that nobody knows yet', () => {
  expect(hereOf({ titles: 40, have: 3, waits: 9 })).toBe('3 of 40 titles here');
  expect(hereOf({ titles: 40, have: 0, waits: 9 })).toBe('Still being read');
  expect(hereOf({ titles: 40, have: 0, waits: 0 })).toBe('40 titles, none here');
});
test('the search finds a world by any of its words, with or without accents', () => {
  const worlds = [{ name: 'Harbour Collection' }, { name: 'Pokémon' }, { name: 'The Harbour Lights' }];
  expect(named(worlds, 'harb')).toHaveLength(2);
  expect(named(worlds, 'lights the')).toEqual([worlds[2]!]);
  expect(named(worlds, 'pokemon')).toEqual([worlds[1]!]);
  expect(named(worlds, ' ')).toEqual(worlds);
});
test('the menu does not count what cannot be played', () => {
  expect(worldSays({ titles: 9, have: 4, seen: 1 })).toBe('1 of 4 seen');
  expect(worldSays({ titles: 9, have: 0, seen: 0 })).toBe('9 titles');
});
