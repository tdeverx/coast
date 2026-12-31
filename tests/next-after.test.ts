import { expect, test } from 'bun:test';
import { classifyCredits, closingCredits, creditsFromChapters, namesCredits } from '../src/lib/playback/credits';
import type { MediaView } from '../src/lib/ui/types';
import { finishOf, followsIn } from '../src/next/player/after';

const outro = (start: number, end: number, type = 'Outro') => ({ type, start, end });
const at = (now: number, segments: ReturnType<typeof outro>[], chapters: { start: number }[] = []) => closingCredits(classifyCredits(1000, segments, chapters), now, 1000, segments);
test('the credits bring up what comes next, also when a scene follows them', () => {
  expect(at(899, [outro(900, 1000)])).toBeUndefined();
  expect(at(900, [outro(900, 1000)])).toEqual({ start: 900, end: 1000 });
  expect(at(910, [outro(900, 950)])).toEqual({ start: 900, end: 950 });
  expect(at(951, [outro(900, 950)])).toBeUndefined();
});
test('a few seconds left after them, or a chapter inside them, do not end them early', () => {
  expect(at(996, [outro(900, 995)])).toEqual({ start: 900, end: 1000 });
  expect(at(990, [outro(900, 1000)], [{ start: 940 }])).toEqual({ start: 900, end: 1000 });
});
test('credits before another episode in the same file, and none at all, bring up nothing', () => {
  expect(at(460, [outro(450, 480), outro(500, 540, 'Intro')])).toBeUndefined();
  expect(at(990, [])).toBeUndefined();
});

test('a chapter named after the credits stands in for marks that are missing', () => {
  expect(['Credits', ' end credits ', '12. Closing Credits', 'Ending credits'].every(namesCredits)).toBe(true);
  expect(['Opening credits', 'Mid-credits scene', 'Post-credits', 'After the credits', 'Chapter 12', '', undefined, null].some(namesCredits)).toBe(false);
  const credits = true as const;
  expect(creditsFromChapters(1000, [], [{ start: 0 }, { start: 900, credits }])).toEqual([outro(900, 1000)]);
  expect(creditsFromChapters(1000, [], [{ start: 960 }, { start: 900, credits }])).toEqual([outro(900, 960)]);
  // The server's own marks come first, and credits at the start are not the end.
  expect(creditsFromChapters(1000, [outro(920, 1000)], [{ start: 900, credits }])).toEqual([outro(920, 1000)]);
  expect(creditsFromChapters(1000, [outro(10, 60, 'Intro')], [{ start: 20, credits }])).toEqual([outro(10, 60, 'Intro')]);
});

const film = (id: string, more: Partial<MediaView> = {}) => ({ id, title: `Movie ${id}`, kind: 'movie', available: true, ...more }) as MediaView;
test('after a movie comes the next one in its smallest collection that is here and not seen', () => {
  const item = film('b'), big = { id: 'x', title: 'All of them', items: ['a', 'b', 'e', 'f', 'g', 'i'].map((id) => film(id)) };
  const set = { id: 'y', title: 'Harbour Collection', items: [film('a'), item, film('c', { watched: true }), film('d', { available: false }), film('h')] };
  expect(followsIn({ item, collections: [big, set] })).toMatchObject({ to: { id: 'h' }, why: 'Next in Harbour' });
  expect(followsIn({ item, collections: [{ ...set, items: set.items.slice(0, 4) }] })).toBeUndefined();
  expect(followsIn({ item })).toBeUndefined();
});
test('the screen names what to watch, or what was finished, and an episode that is missing', () => {
  const seen = film('a');
  expect(finishOf({ seen, to: film('b'), why: 'Next in Harbour' })).toMatchObject({ id: 'b', path: 'Next in Harbour', note: undefined });
  expect(finishOf({ seen })).toMatchObject({ id: 'a', path: 'You finished' });
  expect(finishOf({ seen }, film('c', { title: 'Slack Tide' }))).toMatchObject({ path: undefined, note: 'Slack Tide is next, but it isn’t here to play' });
});
