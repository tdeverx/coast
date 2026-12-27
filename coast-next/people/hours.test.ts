import { expect, test } from 'bun:test';
import { jellyfinSettingsSchema, scheduleDays } from '../../src/lib/auth/jellyfin-preset';
import * as v from 'valibot';
import { asTime, clock, days, fresh, good, isZone, most, ofTime, open, says, sum, type Window } from './hours';

const one = (days: Window['days'], from: number, to: number): Window => ({ id: `${days}-${from}`, days, from, to });

test('every day Coast knows today can be picked, and no other', () => {
  expect(days.map(({ value }) => value).sort()).toEqual([...scheduleDays].sort());
});
test('what is made here is what Coast takes today', () => {
  const take = (windows: Window[]) => v.safeParse(jellyfinSettingsSchema, { AccessSchedules: windows.map(({ days, from, to }) => ({ DayOfWeek: days, StartHour: from, EndHour: to })) }).success;
  expect(take([fresh('a'), one('Weekend', 9.25, 24), one('Monday', 0, 0.25)])).toBe(true);
  expect(take(Array.from({ length: most }, (_, i) => fresh(String(i))))).toBe(true);
  expect(take(Array.from({ length: most + 1 }, (_, i) => fresh(String(i))))).toBe(false);
  // What is not good here is refused there too.
  for (const bad of [one('Monday', 20, 8), one('Monday', 8, 8)]) expect([good(bad), take([bad])]).toEqual([false, false]);
});
test('a time is kept in quarters, and the end of the day is midnight', () => {
  expect([clock(7), clock(7.25), clock(19.75), clock(24)]).toEqual(['7:00', '7:15', '19:45', 'midnight']);
  expect([asTime(7.25), asTime(24), asTime(0)]).toEqual(['07:15', '00:00', '00:00']);
  expect([ofTime('07:15'), ofTime('7:10'), ofTime('23:55'), ofTime('00:00'), ofTime('00:00', true), ofTime('soon')]).toEqual([7.25, 7.25, 24, 0, 24, undefined]);
  for (const hour of [0, 6.5, 12.75, 23.75]) expect(ofTime(asTime(hour))).toBe(hour);
});
test('it says them in a few words', () => {
  expect(sum([])).toBe('Any time');
  expect(says(one('Weekday', 7, 20))).toBe('7:00 to 20:00');
  expect(sum([one('Weekday', 7, 20)])).toBe('Weekdays, 7:00 to 20:00');
  expect(sum([one('Saturday', 9, 24), one('Sunday', 9, 21.5), fresh('x')])).toBe('Saturday, 9:00 to midnight and 2 more');
});
test('any window that holds the moment lets them play', () => {
  const windows = [one('Weekday', 16, 20), one('Weekend', 9, 21), one('Friday', 20, 22.5)];
  expect(open([], 'Monday', 3)).toBe(true);
  expect([open(windows, 'Monday', 15.75), open(windows, 'Monday', 16), open(windows, 'Monday', 20)]).toEqual([false, true, false]);
  expect([open(windows, 'Friday', 22), open(windows, 'Saturday', 22), open(windows, 'Sunday', 9)]).toEqual([true, false, true]);
  expect(open([one('Everyday', 8, 20)], 'Sunday', 12)).toBe(true);
});
test('a time zone is one the browser knows', () => {
  expect([isZone('Europe/London'), isZone('Mars/Olympus'), isZone('+02:00'), isZone('')]).toEqual([true, false, false, false]);
});
