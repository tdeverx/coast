import { expect, test } from 'bun:test';
import { skippable } from './playing';

const of = (type: string, start: number, end: number) => ({ type, start, end }), at = (at: number, ...segments: ReturnType<typeof of>[]) => skippable({ at, length: 1000, segments })?.label;

test('says what can be skipped, only while it is on', () => {
  const all = [of('Recap', 0, 50), of('Intro', 50, 80), of('Commercial', 300, 330), of('Preview', 700, 720)];
  expect([0, 50, 79, 80, 310, 710].map((now) => at(now, ...all))).toEqual(['Skip recap', 'Skip intro', 'Skip intro', undefined, 'Skip ads', 'Skip preview']);
});
test('credits only with something after them', () => {
  expect(at(910, of('Outro', 900, 950))).toBe('Skip credits');
  expect(at(910, of('Outro', 900, 999))).toBeUndefined();
});
test('leaves out what is too short or has no name', () => {
  expect(at(10, of('Intro', 10, 12))).toBeUndefined();
  expect(at(10, of('Unknown', 0, 90))).toBeUndefined();
  expect(at(10, of('toString', 0, 90))).toBeUndefined();
  expect(skippable({ at: 10, length: 1000 })).toBeUndefined();
});
