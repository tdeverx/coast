import { expect, test } from 'bun:test';
import { written } from 'coastal/plain';
import { backAgain, beside, daysOf, dollars, partOf, placed, shortly } from '../src/next/stats/says';
import { block, card, dots, gates, marks, money, nights, panels, prints, ridge, road, scores, share, songs, wall, years, type Volume } from '../src/next/stats/pictures';

const crowd = { me: { name: 'You' }, people: [{ id: 'j', name: 'June' }, { id: 't', name: 'Theo' }] }, now = new Date(2026, 11, 31, 12);
const eps = Array.from({ length: 24 }, (_, i) => ({ id: `e${i}`, name: `Episode ${i + 1}`, seen: i < 5, minutes: 45 }));
const issues: Volume[] = Array.from({ length: 100 }, (_, i) => ({ id: `i${i}`, name: `Issue ${i + 1}`, seen: i < 50, far: i < 50 ? 1 : i === 50 ? 0.4 : 0, pages: 20 }));

test('numbers are said in words people use', () => {
  expect([1, 3, 12, 21].map(placed)).toEqual(['First', 'Third', '12th', '21st']);
  expect([partOf(1, 19, 'hour'), partOf(1, 2, 'hour'), partOf(6, 8, 'play')]).toEqual(['One hour in 19', 'About half', 'More than half']);
  expect([backAgain(365, 1405), backAgain(100, 300), backAgain(100, 330), backAgain(100, 40), backAgain(100, 150)]).toEqual(['Almost 4 times back', '3 times back', 'Over 3 times back', 'It never made it back', 'More than it cost']);
  expect(dollars(1405000000)).toBe('$1.41 billion');
  expect([shortly(587), shortly(120), shortly(5)]).toEqual(['9h 47m', '2h', '5m']);
  expect(daysOf({ from: '2026-02-03T20:00:00', to: '2026-02-14T01:00:00' })).toBe(12);
  expect(beside([{ name: 'June', ahead: 3 }, { name: 'Theo', ahead: 0 }, { name: 'Ana', ahead: 9, done: true }], '')).toEqual({ big: 'Theo is with you', line: 'June is 3 ahead, Ana is done' });
});
test('what has too little to show is not there', () => {
  expect([years([{ year: 2026, times: 9 }], [], 'time'), card([{ to: '2026-01-01' }], crowd, undefined), money(undefined), wall(eps, { e1: 4, e2: 5 }), dots(4, 'a'), road(eps, 5, [], crowd), marks(issues, 5, [], crowd), scores([{ much: 4 }], crowd, 'play'), panels(issues, { i1: 5 }), block(0, 300), block(300, 300), nights([eps[5]!]), gates({}, 60), gates({ story: 600 }, 700), ridge({ story: 600 }, [{ much: 60 }], crowd), share({ mine: 5, all: 5 }, { one: 'page', says: String, this: '', all: '' }), prints(issues, 100)].filter(Boolean)).toEqual([]);
  expect(songs([{ name: 'A', seconds: 1, plays: 0 }, { name: 'B', seconds: 1, plays: 0 }, { name: 'C', seconds: 1, plays: 0 }])).toEqual([]);
});
test('a show says when you are done at each pace, and never lays out more than two weeks', () => {
  const eighth = written(new Date(2027, 0, 8), { day: 'numeric', month: 'long' });
  const nine = nights(eps.slice(5, 14), undefined, now)!;
  expect(nine.form.says).toEqual({ big: `Done on ${eighth}`, line: '9 episodes left, 6h 45m' });
  expect(nine.paces?.map(({ label, form }) => [label, form.says.big])).toEqual([['1 a day', `Done on ${eighth}`], ['2 a day', 'Done on Monday'], ['3 a day', 'Done on Saturday']]);
  expect(nights(eps.slice(0, 2), undefined, now)!.paces?.at(-1)?.form.says.big).toBe('Done today');
  const all = nights([...eps, ...eps].map((one, i) => ({ ...one, id: String(i) })), undefined, now)!;
  expect(all.paces?.map(({ value }) => value)).toEqual(['4', '5', '6']);
  expect(nights(Array.from({ length: 90 }, () => eps[0]!), undefined, now)).toBeUndefined();
});
test('a friend stands where they are now, which is after the last one they finished', () => {
  const way = road(eps, 5, [{ who: 'j', in: 'e7', far: 1 }, { who: 't', in: 'e23', far: 1 }], crowd)!.form;
  expect(way).toMatchObject({ as: 'road', you: 5, says: { big: 'June is 3 ahead', line: 'Theo is done' }, on: [{ at: 5 }, { who: { name: 'June' }, at: 8 }, { who: { name: 'Theo' }, at: 23 }] });
});
test('a long run only shows what is around you, and keeps everyone at its edges', () => {
  const pile = marks(issues, 50.4, [{ who: 'j', in: 'i2', far: 1 }, { who: 'j', in: 'i40', far: 0.5 }, { who: 't', in: 'i99', far: 0.5 }], crowd)!.form;
  if (pile.as !== 'marks') throw new Error();
  expect(pile.parts).toHaveLength(40);
  expect(pile.parts[Math.floor(pile.you)]!.big).toBe('Issue 51');
  expect(pile.on.map(({ who, at }) => [who.name, pile.parts[at]!.big])).toEqual([['You', 'Issue 51'], ['June', 'Issue 41'], ['Theo', pile.parts.at(-1)!.big]]);
  const page = prints(issues, 50.4, { at: 8, of: 20 })!.form;
  expect(page.says.big).toBe('Page 8 of 20'); expect(page.parts.map(({ big }) => big)).toEqual(['Issue 49', 'Issue 50', 'Issue 51', 'Issue 52', 'Issue 53']);
});
test('who has the most says what it takes to pass the next one', () => {
  expect(scores([{ who: 'j', much: 41 }, { much: 12 }, { who: 't', much: 3 }], crowd, 'hour')!.form.says).toEqual({ big: 'Second place', line: '30 more hours and you are past June' });
  expect(scores([{ much: 12 }, { who: 't', much: 3 }], crowd, 'hour')!.form.says).toEqual({ big: 'First place', line: 'Theo is 9 hours behind' });
});
test('ends of a game that are as far are one', () => {
  expect(gates({ story: 600, extras: 610, all: 1200 }, 120)!.form.parts).toHaveLength(2);
});
