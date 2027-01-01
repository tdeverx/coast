import { describe, expect, mock, test } from 'bun:test';
import type { Clubs as All, ClubTile, Far } from '../src/lib/clubs/model';
import type { WordPlace } from '../src/lib/social/words';
import type { ShelfItem } from '../src/lib/ui/shelves/types';
import { clubRows } from '../src/next/together/feed';
import { together } from '../src/next/together/model';
import { partOf } from '../src/next/together/words';
import { Picks } from '../src/next/clubs/picks.svelte';
import { farOf, waitsOf } from '../src/next/clubs/far';

const place = (more: Partial<WordPlace> = {}): WordPlace => ({ at: null, finished: false, unit: 'seconds', season: null, episode: null, track: null, ...more });
const far = (more: Partial<Far>): Far => ({ id: 'june', place: null, part: null, through: false, ...more });
const title = (id: string, kind = 'movie') => ({ id, title: id, kind, available: true }) as ShelfItem;
const club = { id: 'c', name: 'Sundays', members: [], now: [], wall: [] } as unknown as ClubTile;
const said = (all: Partial<All>): All => ({ clubs: [], asks: [], ...all });

describe('clubs', () => {
  test('come first in Friends for who is in one or asked into one', () => {
    const rows = [together('live', { as: 'more' }), together('friends', { as: 'more' })];
    expect(clubRows(undefined, rows)).toBe(rows);
    expect(clubRows(said({ clubs: [club] }), rows).map(({ key }) => key)).toEqual(['clubs', 'live', 'friends']);
    expect(clubRows(said({ asks: [{ id: 'a', name: 'New', by: null, people: 2 }] }), rows)[0]!.key).toBe('clubs');
  });
  test('without one the way to a first one stands before all friends, and needs some', () => {
    const live = together('live', { as: 'more' });
    expect(clubRows(said({}), [live, together('friends', { as: 'more' })]).map(({ key }) => key)).toEqual(['live', 'clubs', 'friends']);
    expect(clubRows(said({}), [live])).toEqual([live]);
  });
  test('how far someone is reads at a glance', () => {
    expect(farOf(far({ through: true }))).toBe('Finished it');
    expect(farOf(far({}))).toBe('Not begun');
    expect(farOf(far({ place: place({ season: 1, episode: 3 }) }))).toBe('S01E03');
    expect(farOf(far({ place: place({ at: 600 }), part: 0.339 }))).toBe('33% in');
    expect(partOf(place({ track: 4 }))).toBe('Track 4');
  });
  test('what waits says from where on, and nothing when nothing does', () => {
    expect(waitsOf(2, place({ season: 1, episode: 5 }))).toBe('2 more from S01E05 on');
    expect(waitsOf(0, place())).toBeUndefined();
  });
});

describe('a press on a title', () => {
  const begin = (as: 'new' | 'suggest' | 'begin', why = '') => {
    const tell = mock(async () => true), titles: ShelfItem[] = [];
    const page = { rounds: [{ title: title('on') }], ideas: [{ id: 'i', title: title('mine'), by: { mine: true }, voted: true }, { id: 'j', title: title('theirs'), by: { mine: false }, voted: true }] };
    const adding = { as, of: as === 'new' ? undefined : 'c', why, titles, has: (one: ShelfItem) => titles.includes(one), flips: (one: ShelfItem) => { const at = titles.indexOf(one); if (at < 0) titles.push(one); else titles.splice(at, 1); } };
    return { tell, adding, picks: new Picks({ tell, page: () => page } as never, adding as never) };
  };
  test('only puts it in a new club', () => {
    const { tell, picks } = begin('new'), one = title('one');
    expect(picks.pick(one)).toBe('one is in');
    expect(picks.pick(one)).toBe('one is out');
    expect(tell).not.toHaveBeenCalled();
  });
  test('suggests with the reason, once', async () => {
    const { tell, picks, adding } = begin('suggest', '  Short  ');
    picks.pick(title('new'));
    await Promise.resolve();
    expect(tell.mock.calls[0] as unknown[]).toEqual(['c', { action: 'suggest', workId: 'new', why: 'Short' }, 'Suggesting it']);
    await Promise.resolve();
    expect(adding.why).toBe('');
  });
  test('takes your own out, and only your vote from what someone else suggested', () => {
    const { tell, picks } = begin('suggest');
    picks.pick(title('mine')); picks.pick(title('theirs'));
    expect((tell.mock.calls as unknown[][]).map(([, what]) => what)).toEqual([{ action: 'withdraw', idea: 'i' }, { action: 'vote', idea: 'j', on: false }]);
  });
  test('leaves what the club is on alone', () => {
    const { tell, picks } = begin('begin');
    expect(picks.pick(title('on'))).toBe('You are on on already');
    expect(tell).not.toHaveBeenCalled();
  });
});
