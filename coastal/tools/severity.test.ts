import { expect, test } from 'bun:test';
import { frameCounter, periodOf } from './frames';
import { readings, type Counted } from './severity';

const fine: Counted = { fps: 60, period: 1000 / 60, worst: 17, pauses: [], pictures: 0 };
const tone = (id: string, more: Partial<Counted>) => readings({ ...fine, ...more }).find((one) => one.id === id)?.tone;

test('a page at rest is all green', () => {
  expect(readings(fine).every(({ tone }) => tone === 'success')).toBe(true);
  expect(readings(fine).some(({ id }) => id === 'film')).toBe(false);
});

test('every number goes from fine to felt', () => {
  expect([60, 45, 30].map((fps) => tone('rate', { fps }))).toEqual(['success', 'warning', 'danger']);
  expect(tone('rate', { fps: 60, period: 1000 / 120 })).toBe('danger');
  expect([30, 50, 90].map((worst) => tone('worst', { worst }))).toEqual(['success', 'warning', 'danger']);
  expect([[], [60, 80], [60, 60, 60], [300]].map((pauses) => tone('pauses', { pauses }))).toEqual(['success', 'warning', 'danger', 'danger']);
  expect([6, 14, 15].map((redrawn) => tone('redrawn', { glass: { redrawn, each: 1, most: 1 } }))).toEqual(['success', 'warning', 'danger']);
  expect([[2, 4], [2, 14], [9, 9]].map(([each, most]) => tone('glass', { glass: { redrawn: 1, each: each!, most: most! } }))).toEqual(['success', 'warning', 'danger']);
  expect([undefined, 900, 2500].map((answer) => tone('answer', { answer }))).toEqual(['success', 'warning', 'danger']);
  expect([1e6, 2e7, 3e7].map((pictures) => tone('pictures', { pictures }))).toEqual(['success', 'warning', 'danger']);
});

test('a film that is loaded to its end is not short of anything', () => {
  const film = { shown: 240, dropped: 0, ahead: 2, whole: false };
  expect(tone('film', { film })).toBe('danger');
  expect(tone('film', { film: { ...film, whole: true } })).toBe('success');
  expect(tone('film', { film: { ...film, dropped: 5, ahead: 20 } })).toBe('warning');
});

test('the rate of the screen is found, and a slow page is not a slow screen', () => {
  const steady = (ms: number) => Array.from({ length: 60 }, () => ms);
  expect(Math.round(1000 / periodOf(1000 / 60, steady(1000 / 120)))).toBe(120);
  expect(Math.round(1000 / periodOf(1000 / 120, steady(1000 / 60)))).toBe(60);
  // Every other picture missed, with a few in time: still the same screen.
  expect(periodOf(1000 / 60, [...steady(1000 / 30), 16, 17])).toBe(1000 / 60);
  const counter = frameCounter();
  for (let at = 0; at < 2000; at += 1000 / 120) counter.frame(at);
  expect(counter.screen().fps).toBe(120);
  expect(Math.round(1000 / counter.screen().period)).toBe(120);
});
