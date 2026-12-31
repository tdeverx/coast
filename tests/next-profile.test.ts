import { expect, test } from 'bun:test';
import { firstLook, type ProfileTop } from '../src/lib/profile/top';
import { there } from '../src/next/page/sheet';
import { bestOf, featured, moreFrom } from '../src/next/profile/rows';
import { pathOf } from '../src/next/progress/views';

const film = { id: 'west', title: 'West', kind: 'movie', backdrop: '/wide', poster: '/poster', available: true } as const;
const me: ProfileTop = {
  username: 'shore', closed: false, name: 'Shore', id: 'one', mine: true, avatar: null, story: 'At sea',
  now: false, friend: false, canCompare: false, favourites: [film as never], as: 'picture', picture: film as never,
  edit: firstLook, since: '2026-12-20T09:00:00Z', friends: 1,
};

test('only the chosen picture, poster wall or tint is used for a profile', () => {
  expect(featured(me)).toMatchObject({ art: ['/wide', '/poster'], facts: ['Here since December 2026', '1 friend'] });
  const glow = featured({ ...me, as: 'glow' }, undefined, 'sky');
  expect(glow.tint).toBe('sky');
  expect(glow.art).toBeUndefined();
  const posters = featured({ ...me, as: 'wall' });
  expect(posters.wall).toHaveLength(18);
  expect(posters.art).toBeUndefined();
  expect(featured({ ...me, as: 'wall', favourites: [] }).wall).toBeUndefined();
  expect(featured({ closed: true, username: 'shore' }, undefined, 'sky', 71)).toEqual({
    id: 'top shore', name: 'shore', face: { name: 'shore' }, story: 'shore keeps this page closed for now.', facts: [],
  });
});

test('favourites keep their order and unshared rows disappear without a placeholder', () => {
  const items = [{ ...film, id: 'east' }, film, film] as never[];
  const rows = bestOf(items).filter(there);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ as: 'best', name: 'Movies', titles: [{ id: 'east' }, { id: 'west' }] });
  expect(bestOf([film] as never[], [{ ...film, id: 'north' }, film] as never[]).filter(there)[0]).toMatchObject({ titles: [{ id: 'west' }, { id: 'north' }] });
  expect(moreFrom('shore', { best: [], both: [], apart: [], fresh: [], upcoming: [] }).filter(there)).toEqual([]);
});

test('profile progress asks for the right person across all media, leaving the Home filter alone', () => {
  const get = (username?: string) => new URL(pathOf('later', { type: 'all', here: false }, { segments: 'true' }, username), 'https://example.invalid').searchParams;
  expect(get().get('category')).toBe('screen');
  expect(get().has('username')).toBe(false);
  expect(get('Sea Air').get('username')).toBe('Sea Air');
  expect(get('Sea Air').get('view')).toBe('watchlist');
  expect(get('Sea Air').has('category')).toBe(false);
});

test('a managed profile goes by its name at home, and says when it rests', () => {
  expect(featured({ ...me, username: 'home-1', name: 'Robin', home: true })).toMatchObject({ name: 'Robin', face: { name: 'Robin' } });
  expect(featured({ closed: true, username: 'home-1', resting: 'Robin' })).toEqual({
    id: 'top home-1', name: 'Robin', face: { name: 'Robin' }, story: 'This page is closed outside the hours set at home.', facts: [],
  });
});
