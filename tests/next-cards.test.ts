import { expect, test } from 'bun:test';
import * as v from 'valibot';
import { corners } from 'coastal/plain';
import { cardPlacesSchema } from '../src/lib/card-places';
import { badges, badgesOf, hereOf, kinds, standard } from '../src/next/card/badges';
import { asked, partsOf, viewOf, viewsOf } from '../src/next/progress/views';
import { factsOf, shownOf } from '../src/next/titles';
import type { MediaView } from '../src/lib/ui/types';

const now = new Date(2026, 5, 1), says = (facts: Parameters<typeof badgesOf>[0]) => badgesOf(facts, now).map(({ label }) => label);
const view = (more: Partial<MediaView>): MediaView => ({ id: 'a', kind: 'movie', title: 'A film', available: true, progress: 0, duration: 0, watched: false, playCount: 0, watchlist: false, favourite: false, collected: false, dropped: false, rating: null, ...more });

test('nothing to say is no badge, and each says what it knows', () => {
  expect(says({ left: 0, behind: 0, friends: [], match: 40, watched: false, comes: new Date(2026, 4, 1) })).toEqual([]);
  expect(says({ request: 'coming', comes: new Date(2026, 6, 3), left: 95, rating: 4.5 })).toEqual(['On its way', '3 Jul', '1 hr 35 min left', '4.5']);
  expect(says({ match: 80, friends: [{ name: 'June' }, { name: 'Sol' }] })).toEqual(['For you', 'June and Sol']);
  expect([{}, { request: 'ready' as const }, { request: 'asked' as const }].map((facts) => hereOf(facts, now))).toEqual([true, true, false]);
});
test('a kind of card starts with badges it can have, each in one corner', () => {
  for (const { id: kind } of kinds) {
    const used = corners.flatMap((corner) => standard[kind][corner] ?? []);
    expect(new Set(used).size).toBe(used.length);
    for (const id of used) expect(badges.find((badge) => badge.id === id)!.on).toContain(kind);
  }
});
test('several badges are kept per corner in their order, and nothing else', () => {
  const kept = { film: { corners: { 'top-right': ['left', 'saved'], 'top-left': [] }, shape: 'wide', caption: true } };
  expect(v.parse(cardPlacesSchema, kept) as unknown).toEqual(kept);
  expect(v.safeParse(cardPlacesSchema, { film: { corners: { 'top-left': ['left', 'left'] } } }).success).toBe(false);
  expect(v.safeParse(cardPlacesSchema, { film: { corners: { 'top-left': ['price'] } } }).success).toBe(false);
  expect(v.safeParse(cardPlacesSchema, { game: {} }).success).toBe(false);
});
test('the progress row has the five parts, named as the server names them', () => {
  expect(viewsOf(false)).toEqual(['continue', 'next', 'paused', 'later', 'favourites']);
  expect(asked('later')).toBe('watchlist');
  expect(viewOf('watchlist')).toBe('later');
  expect(partsOf(viewsOf(false), ['continue', 'later'], 'paused').filter(({ disabled }) => !disabled).map(({ value }) => value)).toEqual(['continue', 'paused', 'later']);
  expect(partsOf(viewsOf(false), undefined, 'continue').some(({ disabled }) => disabled)).toBe(false);
});
test('a title from the server says what is different for you', () => {
  expect(factsOf(view({ progress: 600, duration: 6000, rating: 4, watchlist: true }), now)).toMatchObject({ left: 90, rating: 4, saved: true, watched: false });
  expect(factsOf(view({ progress: 6000, duration: 6000, watched: true }), now).left).toBeUndefined();
  expect(factsOf(view({ kind: 'show', completedEpisodes: 3, totalEpisodes: 10 }), now).behind).toBe(7);
  expect(factsOf(view({ releaseDate: '2026-07-01' }), now).comes).toEqual(new Date('2026-07-01'));
  expect(factsOf(view({ releaseDate: '2026-01-01' }), now).comes).toBeUndefined();
  expect(factsOf(view({ captionStatus: { label: 'Pending', icon: 'clock', tone: 'pending' } }), now).request).toBe('asked');
});
test('an episode in the progress row is named by its series', () => {
  const episode = view({ kind: 'episode', title: 'Chapter 2', showTitle: 'Saltglass', seasonNumber: 1, episodeNumber: 2, backdrop: 'wide.jpg' });
  expect(shownOf(episode, true)).toMatchObject({ name: 'Saltglass', line: 'Season 1, episode 2', kind: 'episode', href: '/media/a', wide: 'wide.jpg', tall: 'wide.jpg' });
  expect(shownOf(view({ year: 2024, available: false }))).toMatchObject({ name: 'A film', line: '2024', kind: 'film', away: true });
});
