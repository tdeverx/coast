import { expect, test } from 'bun:test';
import type { Word, WordPlace } from '../src/lib/social/words';
import type { ShelfItem } from '../src/lib/ui/shelves/types';
import { roundsOf, saidOn, weekRow, weeksOf } from '../src/next/together/feed';
import { about, talkId } from '../src/next/together/model';
import { placeOf } from '../src/next/together/words';

const film = { id: 'wind', title: 'Wind', kind: 'movie', available: true } as ShelfItem;
const titles = { wind: film };
const place: WordPlace = { at: 612, finished: false, unit: 'seconds', season: null, episode: null, track: null };
const comment = (id: string): Word => ({
  id, kind: 'comment', body: id, workId: 'wind', username: 'River', mine: false, avatar: null, canReply: true,
  parentId: null, createdAt: '2026-01-01', place, sealed: false, stars: null, reactions: [],
});

test('a conversation straddling pages has one card with the last three messages and a count for later', () => {
  const said = saidOn([
    { titles, words: [comment('d'), comment('c')], waiting: { wind: 1 }, more: true },
    { titles, words: [comment('c'), comment('b'), comment('a')], waiting: { wind: 2 }, more: false },
  ]);
  const rounds = roundsOf(said);
  expect(rounds).toHaveLength(1);
  const row = rounds[0]!.piece;
  if (row.as !== 'comments') throw Error('Expected comments');
  expect(row.round.words.map(one => one.id)).toEqual(['b', 'c', 'd']);
  expect(row.round.waiting).toBe(3);
  expect(said.comments).toHaveLength(4);
  expect(talkId({ title: about(row.round.title), view: 'comments' })).toBe('talk/comments/wind');
});

test('a waiting title and a review without words produce no comment previews', () => {
  const review: Word = { ...comment('stars'), kind: 'review', stars: 4, sealed: true, body: null };
  const said = saidOn([{ titles, words: [review], waiting: { wind: 2 }, more: false }]);
  expect(roundsOf(said)).toEqual([]);
  expect(said.waiting.get('wind')?.count).toBe(2);
  expect(said.reviews[0]?.word).toBe(review);
  expect(talkId({ title: about(said.reviews[0]!.title), view: 'review', reviewId: review.id })).toBe('talk/review/stars');
});

test('a place distinguishes the episode, song, reading page and playing minute from movie time', () => {
  expect(placeOf({ ...place, season: 2, episode: 1 })).toBe('S02E01 · 10:12');
  expect(placeOf({ ...place, track: 3, at: 0 })).toBe('Track 3 · The beginning');
  expect(placeOf({ ...place, unit: 'pages' })).toBe('Page 612');
  expect(placeOf({ ...place, unit: 'minutes' })).toBe('612 min');
  expect(placeOf({ ...place, finished: true })).toBe('The end');
});

test('activity can repeat a title for different friends without repeating an event at a page boundary', () => {
  const event = (id: string) => ({
    ...film, captionActor: { username: id }, captionActivity: { id, dateKnown: true, occurredAt: '2026-12-04' },
  } as ShelfItem);
  const now = Date.parse('2026-12-05'), weeks = weeksOf([event('River'), event('Sky'), event('Sky')], now);
  expect(weeks).toHaveLength(1);
  expect(weekRow(weeks[0]!, now)).toMatchObject({ piece: { name: 'This week', items: [{ id: 'River' }, { id: 'Sky' }] } });
});
