import { expect, test } from 'bun:test';
import { partAt, partsOf, skippable } from './playing';

const of = (type: string, start: number, end: number) => ({ type, start, end }), at = (at: number, ...segments: ReturnType<typeof of>[]) => skippable({ at, length: 1000, segments })?.label;

test('says what can be skipped, only while it is on', () => {
  const all = [of('Recap', 0, 50), of('Intro', 50, 80), of('Commercial', 300, 330), of('Preview', 700, 720)];
  expect([0, 50, 79, 80, 310, 710].map((now) => at(now, ...all))).toEqual(['Skip recap', 'Skip intro', 'Skip intro', undefined, 'Skip ads', 'Skip preview']);
});
test('says what it is too, for beside its line', () => {
  expect(skippable({ at: 60, length: 1000, segments: [of('Intro', 50, 80)] })).toEqual({ type: 'Intro', start: 50, end: 80, name: 'Intro', label: 'Skip intro' });
});
test('credits only with something after them', () => {
  expect(at(910, of('Outro', 900, 950))).toBe('Skip credits');
  expect(at(910, of('Outro', 900, 999))).toBeUndefined();
  expect(skippable({ at: 910, length: 1000, segments: [of('Outro', 900, 999)] }, true)).toMatchObject({ label: 'Skip credits', last: true });
  expect(skippable({ at: 910, length: 1000, segments: [of('Outro', 900, 950)] }, true)?.last).toBeUndefined();
});
test('leaves out what is too short or has no name', () => {
  expect(at(10, of('Intro', 10, 12))).toBeUndefined();
  expect(at(10, of('Unknown', 0, 90))).toBeUndefined();
  expect(at(10, of('toString', 0, 90))).toBeUndefined();
  expect(skippable({ at: 10, length: 1000 })).toBeUndefined();
});

const cuts = (least: number, chapters: number[], ...segments: ReturnType<typeof of>[]) => partsOf({ length: 1000, chapters: chapters.map((at) => ({ at, title: `At ${at}` })), segments }, least).map(({ from }) => from);
test('cuts the line at chapters and at both ends of an intro', () => {
  expect(cuts(0, [])).toEqual([0]);
  expect(cuts(0, [0, 400, 400, 1200], of('Intro', 50, 80), of('Outro', 900, 1000))).toEqual([0, 50, 80, 400, 900]);
  expect(cuts(0, [], of('Unknown', 50, 80), of('Intro', 100, 101))).toEqual([0]);
});
test('a part that would be too short joins its neighbour, and a chapter gives way before an intro', () => {
  expect(cuts(10, [52, 78, 500], of('Intro', 50, 80))).toEqual([0, 50, 80, 500]);
  expect(cuts(10, [4, 995])).toEqual([0]);
  expect(cuts(60, [], of('Intro', 100, 130))).toHaveLength(2);
  expect(cuts(300, [100, 200, 300, 400, 500, 600, 700, 800, 900]).length).toBeLessThanOrEqual(3);
});
test('its parts are the whole line, without a gap', () => {
  const parts = partsOf({ length: 1000, chapters: [{ at: 300, title: 'One' }], segments: [of('Recap', 0, 40), of('Intro', 41, 90)] }, 20);
  expect(parts[0]!.from).toBe(0);
  expect(parts.at(-1)!.to).toBe(1000);
  for (const [i, { to }] of parts.slice(0, -1).entries()) expect(parts[i + 1]!.from).toBe(to);
  for (const { from, to } of parts) expect(to - from).toBeGreaterThanOrEqual(20);
});
test('more chapters than say anything are left out, the intro is not', () => {
  expect(cuts(0, Array.from({ length: 41 }, (_, i) => i * 20 + 5), of('Intro', 50, 80))).toEqual([0, 50, 80]);
});
test('names an intro and the like by what they are, the rest by its chapter', () => {
  const playing = { length: 1000, chapters: [{ at: 0, title: 'One' }, { at: 500, title: 'Two' }], segments: [of('Intro', 50, 80), of('Commercial', 600, 630), of('Outro', 900, 1000)] };
  expect([0, 60, 80, 610, 700, 950].map((at) => partAt(playing, at))).toEqual(['One', 'Intro', 'One', 'Ads', 'Two', 'Credits']);
  expect(partAt({ length: 1000 }, 10)).toBeUndefined();
});
