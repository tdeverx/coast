import { expect, test } from 'bun:test';
import type { Word, WordPlace } from '../src/lib/social/words';
import type { ShelfItem } from '../src/lib/ui/shelves/types';
import type { Known } from '../src/next/hub/friends.svelte';
import { momentOf } from '../src/next/together/moments';
import { pastRows, roundsOf, saidOn, weekRow, weeksOf } from '../src/next/together/feed';
import { about, talkId } from '../src/next/together/model';
import { didsFor, sifted } from '../src/next/together/sift';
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

test('what friends did can be narrowed, in the words of its kind', () => {
  expect(sifted({ who: '', kind: '', did: '', when: '' })).toEqual({});
  expect(sifted({ who: 'r', kind: 'music', did: 'ratings', when: 'year' })).toEqual({ friendId: 'r', category: 'music', activityType: 'ratings', period: 'year' });
  expect(sifted({ who: '', kind: 'show', did: '', when: '' })).toEqual({ mediaKind: 'show' });
  const said = (kind: string) => didsFor(kind).map(({ label }) => label);
  expect([said('book')[1], said('')[1], said('music').includes('Dropped')]).toEqual(['Read', 'Watched, heard, read or played', false]);
});

const now = Date.parse('2026-12-29T12:00:00');
const did = (who: string, id: string, root: ShelfItem, days: number, more = {}) => ({
  ...root, captionSubtitle: 'Watched', captionActor: { username: who }, captionActivity: {
    id, rootId: root.id, dateKnown: true, occurredAt: new Date(now - days * 86400000).toISOString(), kind: 'watch', ...more,
  },
} as ShelfItem);
const show = { id: 'tide', title: 'Tide', kind: 'show', available: true } as ShelfItem;
const river = { id: 'r', key: 'r', name: 'River', how: 'offline', note: {} } as Known, sky = { ...river, id: 's', name: 'Sky' } as Known;
const around = { friends: [river, sky], shows: {}, plan: true };

test('the first of each day has its day, the others stand after it', () => {
  const row = weekRow({ name: 'This week', items: [did('River', '1', film, 1), did('Sky', '2', show, 1), did('Sky', '3', film, 2)] }, now);
  if (row.as !== 'together' || row.piece.as !== 'events') throw Error('Expected events');
  expect(row.piece.items.map(one => one.day)).toEqual([{ place: 28, label: 'Yesterday' }, undefined, { place: 27, label: 'Sunday' }]);
  expect(row.piece.items[0]?.by).toMatchObject({ name: 'River', href: '/profile/River' });
});

test('two friends on one title are worth more than a long sitting, and a title is spoken of once', () => {
  const events = [did('River', '1', show, 1, { episodes: 6 }), did('River', '2', film, 2), did('Sky', '3', film, 3)], told = new Set<string>();
  expect(momentOf(events, around, told)).toMatchObject({ item: { id: 'wind' }, note: 'River and Sky both watched it', does: 'plan', with: [{ id: 'r' }, { id: 's' }] });
  expect(momentOf(events, around, told)).toMatchObject({ item: { id: 'tide' }, note: 'River watched 6 episodes in one go', does: 'react', event: { id: '1' } });
  expect(momentOf(events, around, told)).toBeUndefined();
});

test('without a party to plan, or when you have seen it, there is something to say instead', () => {
  const both = [did('River', '2', film, 2), did('Sky', '3', film, 3)];
  expect(momentOf(both, { ...around, plan: false }, new Set())).toMatchObject({ does: 'comment' });
  expect(momentOf(both.map(one => ({ ...one, watched: true })) as ShelfItem[], around, new Set())).toMatchObject({ does: 'comment' });
});

test('something to do stands between the weeks, and the last one waits until all of it is here', () => {
  const weeks = weeksOf([did('River', '1', show, 1), did('Sky', '2', film, 9)], now);
  const kinds = (more: boolean) => pastRows(weeks, more, now, around, new Set(), [], []).map(row => row.as === 'together' && row.piece.as);
  expect(kinds(true)).toEqual(['events', 'prompt', 'events']);
  expect(kinds(false)).toEqual(['events', 'prompt', 'events', 'prompt']);
});
