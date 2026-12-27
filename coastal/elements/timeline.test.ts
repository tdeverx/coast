import { expect, test } from 'bun:test';
import { day, lay, short, since, time, type Moment } from './timeline';

const at = (date: number, hour: number, minute = 0) => new Date(2026, 11, date, hour, minute).getTime();
const now = at(24, 20, 46);
const moment = (id: string, when: number, waits?: boolean): Moment => ({ note: { id, title: id }, at: when, waits });
const shape = (...given: Parameters<typeof lay>) => lay(...given).map((line) => (line.kind === 'day' ? line.text : line.kind === 'moment' ? line.moment.note.id : line.kind));

test('days read the way people say them', () => {
  expect([now, at(24, 0), at(23, 23, 59), at(18, 9), at(17, 9)].map((when) => day(when, now))).toEqual(['Today', 'Today', 'Yesterday', 'Friday', expect.stringMatching(/17/)]);
});
test('a time leaves out the half of the day', () => { expect(time(now)).toMatch(/^(8|20):46$/); });
test('time runs down to now, and what waits stands under it', () => {
  const moments = [moment('late', at(24, 18)), moment('ask', at(22, 9), true), moment('early', at(23, 9))];
  expect(shape(moments, now, now)).toEqual(['Yesterday', 'early', 'Today', 'late', 'now', 'ask']);
});
test('the line where you last looked stands between what you saw and what you did not', () => {
  const moments = [moment('seen', at(23, 9)), moment('new', at(24, 18))], looked = at(23, 22);
  expect(shape(moments, now, looked, looked)).toEqual(['Yesterday', 'seen', 'looked', 'Today', 'new', 'now']);
  expect(shape(moments, now, now)).not.toContain('looked');
  expect(since([...moments, moment('ask', at(24, 19), true)], looked)).toBe(1);
});
test('nothing yet is just now', () => { expect(shape([], now, now)).toEqual(['now']); });
test('what waits says its day when that was not today', () => {
  expect(short(at(24, 9), now)).toMatch(/^9:00$|^09:00$/);
  expect(short(at(23, 9), now)).toBe('Wed');
});
