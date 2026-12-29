import { afterEach, expect, test } from 'bun:test';
import { writeAs } from 'coastal/plain';
import { badgesOf } from '../src/next/card/badges';
import { dayName, weekName } from '../src/next/library/dates';
import { says as hoursSaid } from '../src/next/people/hours';
import { says } from '../src/next/planning/moments';
import { bumpOf, when } from '../src/next/requests/words';
import { until } from '../src/next/settings/yours/words';
import { clock, day, dayInWeek, fullDay, lately, many, month, time } from '../src/next/when';

const now = new Date(2026, 0, 14, 12), at = new Date(2026, 2, 3, 20, 30), browsers = ['en-GB', 'en-US', 'de-DE'];
const each = <T>(read: () => T) => browsers.map((browser) => { writeAs(browser); return read(); });
/** What keeps `8:30 PM` on one line is no other space to whoever reads it. */
const plain = (text: string | undefined) => text?.replaceAll('\u00a0', ' ');
afterEach(() => writeAs());

test('a day and a time follow the browser, and the words around them stay English', () => {
  expect(each(() => [day(at, now), day(new Date(2027, 2, 3), now), fullDay(at, 'short'), dayInWeek(at, now), month(at, now), plain(time(at)), plain(clock(1530)), lately(new Date(2026, 0, 1), now)])).toEqual([
    ['3 March', '3 March 2027', '3 Mar 2026', 'Tue 3 Mar', 'March', '20:30', '01:30', 'on 1 January'],
    ['March 3', 'March 3, 2027', 'Mar 3, 2026', 'Tue, Mar 3', 'March', '8:30 PM', '1:30 AM', 'on January 1'],
    ['3 March', '3 March 2027', '3 Mar 2026', 'Tue, 3 Mar', 'March', '20:30', '01:30', 'on 1 January'],
  ]);
});
test('a sentence with one in it still reads as one', () => {
  const evening = new Date(2026, 0, 14, 20, 30).toISOString(), first = new Date(2026, 0, 14);
  expect(each(() => [says(evening, now), until(evening, { now }), hoursSaid({ from: 8, to: 24 }), weekName(first, 3), weekName(first, 2), dayName(first, 9)].map(plain))).toEqual([
    ['Tonight at 20:30', 'Until 20:30', '08:00 to midnight', '4 to 10 February', '28 January to 3 February', 'Friday 23'],
    ['Tonight at 8:30 PM', 'Until 8:30 PM', '8:00 AM to midnight', 'February 4 to 10', 'January 28 to February 3', 'Friday 23'],
    ['Tonight at 20:30', 'Until 20:30', '08:00 to midnight', '4 to 10 February', '28 January to 3 February', 'Friday 23'],
  ]);
});
test('a request bumped a while ago keeps the capital of its month', () => {
  const one = { bumps: new Date(2026, 0, 15, 9).toISOString(), bumped: new Date(2026, 0, 2, 9).toISOString(), state: 'pending' } as Parameters<typeof bumpOf>[0];
  expect(each(() => bumpOf(one, undefined, now)?.line).map(plain)).toEqual(['Bumped on 2 January. You can bump it again tomorrow at 09:00', 'Bumped on January 2. You can bump it again tomorrow at 9:00 AM', 'Bumped on 2 January. You can bump it again tomorrow at 09:00']);
  expect(when(new Date(now).toISOString(), now)).toBe('Just now');
});
test('how many there are is said in one way', () => { expect([many(0, 'title'), many(1, 'title'), many(1234, 'title'), many(1, 'entry', 'entries'), many(2, 'entry', 'entries')]).toEqual(['0 titles', '1 title', '1,234 titles', '1 entry', '2 entries']); });
test('a badge is on the same clock', () => {
  const ends = () => badgesOf({ takes: 60 } as Parameters<typeof badgesOf>[0], at).find(({ id }) => id === 'ends')?.label;
  expect(each(ends).map(plain)).toEqual(['Ends 21:30', 'Ends 9:30 PM', 'Ends 21:30']);
});
