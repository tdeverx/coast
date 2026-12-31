import { describe, expect, test } from 'bun:test';
import { left, placeIn, toGo } from '../coastal/elements/playing';
import type { MediaView } from '../src/lib/ui/types';
import { movieLine, reachedIn, setLine, showLine, titleAt, wholeLine } from '../src/next/title/lines';
import { allOf } from '../src/next/title/seasons';

const view = (id: string, more: Partial<MediaView> = {}): MediaView => ({ id, title: `Name of ${id}`, kind: 'movie', available: true, watched: false, watchlist: false, favourite: false, collected: false, dropped: false, rating: null, progress: 0, duration: 0, playCount: 0, ...more });
const does = { id: 'x', name: 'Harbour' };

describe('the bar on the page of a movie', () => {
  const scenes = [{ at: 0 }, { at: 600 }, { at: 1200 }];
  const line = (look?: number) => { const heard: (number | undefined)[] = []; return { heard, line: movieLine({ ...does, scenes, here: 700, length: 1800, look, onlook: (to) => heard.push(to) }) }; };
  test('the steps go from scene to scene, and back at your own it is no longer a look', () => {
    const { heard, line: at } = line(1200);
    at.onback?.();
    expect(at.onskip).toBeUndefined();
    expect(heard).toEqual([undefined]);
  });
  test('close to where you stopped is where you stopped', () => {
    const { heard, line: at } = line();
    at.onseek?.(705); at.onseek?.(900);
    expect(heard).toEqual([undefined, 900]);
  });
  test('looking somewhere else, there is a way back to where you stopped', () => {
    const { heard, line: away } = line(1200), back = away.pages!.find(({ id }) => id === 'back')!;
    expect(line().line.pages).toMatchObject([{ id: 'back', disabled: true }]);
    expect(back.disabled).toBe(false);
    back.onclick!();
    expect(heard).toEqual([undefined]);
  });
  test('it knows whether what plays is this movie', () => expect(['x', 'y'].map((id) => line().line.holds?.(id))).toEqual([true, false]));
  test('without the right to play there is no button', () => expect(line().line.play).toBeUndefined());
});

describe('the bar on the page of a collection', () => {
  const all = [view('a', { watched: true }), view('b', { progress: 30, duration: 120, year: 2013 }), view('c')];
  test('it is lit up to the first you have not seen, and into it when you began', () => {
    expect(reachedIn(all)).toBe(1.25);
    expect(reachedIn([all[0]!, all[2]!])).toBe(1);
    expect(reachedIn([all[0]!])).toBe(1);
    // Seen since the page was opened.
    expect(reachedIn(all, (id) => (id === 'b' ? { watched: true } : undefined))).toBe(2);
  });
  test('it says which one of how many, and what is still to go', () => {
    expect(titleAt(all, 1.25)).toMatchObject({ name: 'Name of b', line: '2013', at: '2 of 3', rest: '1 to go' });
    expect(titleAt(all, 3)).toMatchObject({ name: 'Name of c', rest: 'The last one' });
  });
  test('a press or a hand goes to a title that is there, never past an end', () => {
    const heard: number[] = [], line = setLine({ ...does, all, at: 1.25, label: 'Resume', onlook: (at) => heard.push(at) });
    line.onback?.(); line.onskip?.(); line.onseek?.(99); line.onlook?.(-4); line.onlook?.();
    expect(heard).toEqual([0, 2, 2, 0]);
    expect(setLine({ ...does, all, at: 3, label: 'Play', onlook: () => {} }).onskip).toBeUndefined();
    expect(setLine({ ...does, all, at: 0, label: 'Play', onlook: () => {} }).onback).toBeUndefined();
  });
});

test('every page has the same way back, and none once you are there, also when all of it is seen', () => {
  const all = ['a', 'b', 'c'].map((id) => view(id, { watched: true })), heard: number[] = [];
  const line = (at: number, look?: number) => setLine({ ...does, all, at, look, label: 'Play', onlook: (to) => heard.push(to) });
  expect(line(3, 2)).toMatchObject({ pages: [{ id: 'back', disabled: true }], playing: { look: undefined } });
  expect(line(1, 1)).toMatchObject({ pages: [{ id: 'back', disabled: true }] });
  const away = line(3, 0).pages![0]!;
  expect(away.disabled).toBe(false);
  away.onclick!();
  expect(heard).toEqual([2]);
});

test('what is left is said in one way: a time with a minus, what is counted as still to go', () => {
  expect(left({ kind: 'film', at: 60, length: 120 })).toBe('−1:00');
  expect(left({ kind: 'book', at: 84, length: 412 })).toBe('328 to go');
  expect(left({ kind: 'book', at: 412, length: 412 })).toBe('The last page');
  expect(toGo(0)).toBe('The last one');
  const whole = (one: string, at: number, length: number) => { const { playing } = wholeLine({ id: 'x', name: 'X', one, at, length }); return playing.kind === 'page' ? playing.what(at) : undefined; };
  expect(whole('minute', 0, 114)).toMatchObject({ at: 'Not started', rest: '−1:54:00' });
  expect(whole('hour', 14, 40)).toMatchObject({ at: '14 h', rest: '−26 h' });
  expect(whole('page', 184, 412)).toMatchObject({ at: 'Page 184', rest: '228 to go' });
  expect(whole('percent', 40, 100)).toMatchObject({ at: '40%', rest: '60% to go' });
  expect(whole('hour', 40, 40)).toMatchObject({ rest: 'Done' });
});

test('the bar on the page of a show goes by episode', () => {
  const all = allOf([1, 2].map((episodeNumber) => view(`e${episodeNumber}`, { kind: 'episode', seasonNumber: 1, episodeNumber })), []);
  const heard: number[] = [], line = showLine({ ...does, onplay: () => {}, all, at: 0, label: 'Go on', onlook: (at) => heard.push(at) });
  line.onskip?.();
  expect(line).toMatchObject({ play: 'Go on', onback: undefined, playing: { kind: 'page', length: 2 } });
  expect(heard).toEqual([1]);
});

test('the bubble over the line says the same things for what plays and for a page', () => {
  const what = (at: number) => ({ id: 'p', name: 'Part', at: `${at} h`, rest: '' });
  expect(placeIn({ kind: 'page', id: 'p', title: 'World', at: 0, length: 10, what }, 4)).toMatchObject({ name: 'Part', at: '4 h' });
  expect(placeIn({ kind: 'film', id: 'f', title: 'Ferry', at: 0, length: 300, chapters: [{ at: 0, title: 'Fog' }, { at: 60, title: 'Low water' }] } as Parameters<typeof placeIn>[0], 75)).toMatchObject({ name: 'Low water', at: '1:15' });
});
