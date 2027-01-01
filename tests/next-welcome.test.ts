import { expect, test } from 'bun:test';
import type { One } from '../src/next/notes/gather';
import { sharesOf } from '../src/next/settings/backstage/shares';
import { awayFor, helloAt, named, storiesOf, tells } from '../src/next/welcome/stories';
import { lasting } from '../src/next/when';

const said = (words: (string | { name: string })[]) => words.map((word) => (typeof word === 'string' ? word : word.name)).join('');
const one = (id: string, at: number, title: string, more: { line?: string; about?: string; waits?: boolean; kin?: 'tips' | 'ready'; who?: string; answered?: boolean } = {}): One => {
  const { line, about, waits, kin, who, answered } = more, words = { title, line, faces: who ? [{ name: who }] : undefined };
  return { id, answered, told: { side: 'activity', words, about, kin }, moment: { at, waits, note: { id, ...words } } };
};
const leads = { someone: () => undefined };

test('what a note says is one sentence where it can be', () => {
  expect(tells('Joss saved you a seat', 'Night Ferry', 'Night Ferry')).toBe('Joss saved you a seat for Night Ferry.');
  expect(tells('Theo thinks you’d like this', 'Understory', 'Understory')).toBe('Theo thinks you’d like Understory.');
  expect(tells('Ana asks you along', 'Low Sun, Friday at 20:00', 'Low Sun')).toBe('Ana asks you along to Low Sun, Friday at 20:00.');
  expect(tells('Mira has almost caught up', 'Saltglass, 1 episode behind you', 'Saltglass')).toBe('Mira is one episode behind you on Saltglass.');
  expect(tells('Winterkeep is ready', 'You asked for it', 'Winterkeep')).toBe('Winterkeep is ready. You asked for it.');
  expect(tells('Theo sent you Understory', '“Watch this!”', 'Understory')).toBe('Theo sent you Understory. “Watch this!”');
});

test('a name is only set apart where it is a word of its own', () => {
  expect(named('Al thinks you’d like Also Al.', [{ name: 'Al', someone: true }, { name: 'Also Al' }]).map((word) => (typeof word === 'string' ? word : [word.name]))).toEqual([['Al'], ' thinks you’d like ', ['Also Al'], '.']);
  expect(named('Alright.', [{ name: 'Al' }])).toEqual(['Alright.']);
});

test('what waits comes first, and what was there before they left is not told', () => {
  const { stories, rest } = storiesOf([one('new', 30, 'Something new'), one('old', 5, 'Something old'), one('ask', 1, 'Bea wants to be friends', { waits: true, who: 'Bea' })], 10, 50, 8, leads);
  expect(stories.map(({ id }) => id)).toEqual(['ask', 'new']);
  expect(rest).toBe(0);
});

test('what came once they were back is not told, even where it waits', () => {
  const all = [one('asks', 70, 'Bea wants to be friends', { waits: true, who: 'Bea' }), one('later', 60, 'Something later'), one('then', 30, 'Something then')];
  expect(storiesOf(all, 10, 50, 8, leads).stories.map(({ id }) => id)).toEqual(['then']);
  expect(storiesOf(all.slice(0, 2), 10, 50, 8, leads).stories).toEqual([]);
});

test('several of a kind are one sentence, and what is left out is counted', () => {
  const tips = [one('a', 40, 'Theo thinks you’d like this', { about: 'Understory', kin: 'tips', who: 'Theo' }), one('b', 39, 'Theo thinks you’d like this', { about: 'Low Sun', kin: 'tips', who: 'Theo' })];
  const { stories } = storiesOf(tips, 10, 50, 8, leads);
  expect(stories.map(({ words }) => said(words))).toEqual(['Theo sent you 2 titles. Understory and Low Sun.']);
  expect(storiesOf([...tips, one('c', 38, 'One'), one('d', 37, 'Two')], 10, 50, 1, leads).rest).toBe(2);
});

test('an answer says what came of it', () => {
  expect(said(storiesOf([one('a', 40, 'You’re in', { line: 'Night Ferry, with Joss', about: 'Night Ferry', who: 'Joss', answered: true })], 10, 50, 8, leads).stories[0]!.words)).toBe('You’re in. Night Ferry, with Joss.');
});

test('how long someone was away, and when it is, in words', () => {
  const from = '2026-12-01T12:00:00Z', after = (days: number) => new Date(Date.parse(from) + days * 86_400_000).toISOString();
  expect([6 / 24, 9.4 / 24, 23.8 / 24, 1.1, 3, 7, 21, 200].map((days) => awayFor(from, after(days)))).toEqual(['You were away 6 hours.', 'You were away 9 hours.', 'You were away a day.', 'You were away a day.', 'You were away 3 days.', 'You were away a week.', 'You were away 3 weeks.', 'You were away a while.']);
  expect([2, 8, 13, 20].map(helloAt)).toEqual(['Evening', 'Morning', 'Afternoon', 'Evening']);
  expect([0, 42, 120, 582].map(lasting)).toEqual(['0m', '42m', '2h', '9h 42m']);
});

test('one stream nobody knows the rate of takes as much as the others, and then no sum is said', () => {
  const { shares, rate } = sharesOf([{ id: 'a', bitrate: 18 }, { id: 'b', bitrate: 6 }]);
  expect([shares.get('a'), shares.get('b'), rate]).toEqual([0.75, 0.25, 24]);
  const some = sharesOf([{ id: 'a', bitrate: 18 }, { id: 'b', bitrate: null }]);
  expect([some.shares.get('b'), some.rate]).toEqual([0.5, undefined]);
});
