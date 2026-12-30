import { expect, test } from 'bun:test';
import type { GameAnswer } from '../src/lib/games/pages';
import { gameHero, gotOf, timeIn, wonAt } from '../src/next/games/words';
import { writeAs } from 'coastal/plain';

writeAs('en-GB');

const now = new Date('2026-06-10T20:00:00');
const game = (more: Partial<GameAnswer> = {}): GameAnswer => ({ id: 'g', name: 'Deep Signal', card: { id: 'g', kind: 'game', title: 'Deep Signal', href: '/games/g', workId: 'g', available: true }, by: [], genres: ['Strategy', 'Simulation', 'Third'], facts: [], minutes: 0, days: 0, finished: false, prizes: [], alike: [], ...more }) as GameAnswer;

test('The top of a game says when you played it and how long it still takes', () => {
  expect(gameHero(game({ year: 2018, takes: 1800, minutes: 780, last: '2026-06-09T20:00:00' }), now)).toMatchObject({ facts: ['2018', { label: 'Strategy', href: '/genres/Strategy' }, { label: 'Simulation', href: '/genres/Simulation' }, 'Takes about 30 hr'], note: 'Played yesterday, about 17 hr to go' });
  expect(gameHero(game({ minutes: 5000, takes: 1800, last: '2026-06-10T10:00:00' }), now).note).toBe('Played today');
  expect(gameHero(game({ finished: true, minutes: 10 }), now).note).toBe('You finished it');
  expect(gameHero(game(), now).note).toBeUndefined();
});
test('Your time in it only says what is known', () => {
  expect(timeIn(game())).toEqual([]);
  expect(timeIn(game({ minutes: 45, days: 1, longest: 45, last: '2026-06-09T20:00:00' }), now).map(({ label, value }) => [label, value])).toEqual([['Played', '45 min'], ['Last played', 'Yesterday']]);
  expect(timeIn(game({ minutes: 780, days: 9, longest: 153, takes: 1800 }), now).map(({ label }) => label)).toEqual(['Played', 'Most people take', 'Days with it', 'Longest day']);
});
test('What you got', () => {
  const prizes = [{ id: 'a', name: 'A', done: true, at: '2026-06-01T10:00:00' }, { id: 'b', name: 'B', done: true }, { id: 'c', name: 'C', done: false }];
  expect(gotOf(prizes)).toBe(2);
  expect(prizes.map((one) => wonAt(one, now))).toEqual(['1 June', 'You have it', undefined]);
});
