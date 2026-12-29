import { expect, test } from 'bun:test';
import * as v from 'valibot';
import { corners } from 'coastal/plain';
import { cardPlacesSchema } from '../src/lib/card-places';
import { badges, badgesOf, hereOf, kinds, standard, type BadgeId } from '../src/next/card/badges';
import { asked, hrefOf, keyOf, named, ordersOf, partOf, partsOf, pathOf, typeOf, viewOf, viewsOf } from '../src/next/progress/views';
import { factsOf, shownOf } from '../src/next/titles';
import type { MediaView } from '../src/lib/ui/types';
import { writeAs } from 'coastal/plain';

writeAs('en-GB');

const now = new Date(2026, 5, 1), says = (facts: Parameters<typeof badgesOf>[0]) => badgesOf(facts, now).map(({ label }) => label);
const view = (more: Partial<MediaView>): MediaView => ({ id: 'a', kind: 'movie', title: 'A film', available: true, progress: 0, duration: 0, watched: false, playCount: 0, watchlist: false, favourite: false, collected: false, dropped: false, rating: null, ...more });

test('nothing to say is no badge, and each says what it knows', () => {
  expect(says({ left: 0, behind: 0, friends: [], match: 40, watched: false, comes: new Date(2026, 4, 1) })).toEqual([]);
  expect(says({ request: 'coming', comes: new Date(2026, 6, 3), left: 95, rating: 4.5 })).toEqual(['On its way', '3 Jul', '1 hr 35 min left', '4.5']);
  expect(says({ match: 80, friends: [{ name: 'June' }, { name: 'Sol' }] })).toEqual(['For you', 'June and Sol']);
  expect([{}, { request: 'ready' as const }, { request: 'asked' as const }].map((facts) => hereOf(facts, now))).toEqual([true, true, false]);
});
test('what was looked up is said short, and only what is known', () => {
  const evening = new Date(2026, 5, 1, 20, 14);
  const told = (facts: Parameters<typeof badgesOf>[0]) => badgesOf(facts, evening).map(({ label }) => label);
  expect(told({ told: {} })).toEqual([]);
  expect(told({ takes: 120, seen: { done: 3, of: 8 }, playing: true, party: 'June' })).toEqual(['3 of 8', 'Ends 22:14', 'Playing', 'Join June']);
  expect(told({ comes: new Date(2026, 5, 2, 12) })).toEqual(['2 Jun', 'Tomorrow']);
  expect(told({ comes: new Date(2026, 5, 20) })).toEqual(['20 Jun']);
  expect(told({ told: { fresh: 2, ahead: { name: 'June', by: 2 }, planned: new Date(2026, 5, 5, 20).toISOString(), notes: 1, wanted: 1, popular: true } })).toEqual(['2 new', 'June +2', 'Friday 20:00', '1 note', '1 wants this', 'Popular']);
  expect(told({ told: { silent: true, finale: true, gaps: 2, stopped: new Date(2024, 2, 1).toISOString(), back: '2026-08-20' } })).toEqual(['No subtitles', 'Finale', '2 missing', 'Since 2024', 'Back in August']);
  expect(told({ told: { page: { at: 40, of: 200 }, trophies: { got: 29, of: 30 }, repeat: true, unheard: 3 } })).toEqual(['Page 40', '29 of 30', '1 to go', 'On repeat', '3 unheard']);
  expect(told({ told: { trophies: { got: 30, of: 30 } } })).toEqual(['30 of 30']);
});
test('colour is said badge by badge, and nothing new has a place before someone picks it', () => {
  const tones = (coloured?: (id: BadgeId) => boolean) => Object.fromEntries(badgesOf({ rating: 4, request: 'coming', told: { fresh: 2 } }, now, coloured).map(({ id, tone }) => [id, tone]));
  expect(tones()).toEqual({ request: undefined, rating: undefined, new: 'info' });
  expect(tones((id) => id === 'rating')).toEqual({ request: undefined, rating: 'warning', new: undefined });
  const before = ['request', 'comes', 'left', 'behind', 'rating', 'match', 'friends'];
  for (const { id: kind } of kinds) expect(corners.flatMap((corner) => standard[kind][corner] ?? []).filter((id) => !before.includes(id))).toEqual([]);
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
  expect(v.safeParse(cardPlacesSchema, { podcast: {} }).success).toBe(false);
  expect(v.parse(cardPlacesSchema, { game: { shape: 'wide' }, colours: { rating: true, gaps: false } }) as unknown).toEqual({ game: { shape: 'wide' }, colours: { rating: true, gaps: false } });
  expect(v.safeParse(cardPlacesSchema, { colours: { price: true } }).success).toBe(false);
});
test('the progress row has the five parts, named as the server names them', () => {
  expect(viewsOf(false)).toEqual(['continue', 'next', 'paused', 'later', 'favourites']);
  expect(viewsOf(false, 'all', false)).toEqual(['continue', 'next', 'paused']);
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

test('the page behind the progress row asks for the part it is on, and a link from the classic interface finds its own', () => {
  const filter = { type: 'series', here: true } as const;
  expect(pathOf('later', filter, { page: '2', order: 'left' })).toBe('progress/experiment?kind=show&category=screen&view=watchlist&scope=available&heard=true&page=2&order=left');
  expect(partOf(`${keyOf('paused', filter)} title`)).toBe('paused');
  expect(['all', 'movie', 'show', 'book'].map(typeOf)).toEqual(['all', 'film', 'series', 'book']);
  expect(['watching', 'up-next', 'next', 'watchlist', 'favourites'].map(named)).toEqual(['continue', 'next', 'next', 'later', 'favourites']);
  // A type of its own keeps to itself, and nobody knows how much of a book is left.
  expect((['film', 'book'] as const).map(hrefOf)).toEqual(['/progress', '/progress?kind=book']);
  expect(ordersOf('continue', 'game').map(({ label }) => label)).toEqual(['Latest first', 'A to Z']);
  // What is behind you is only on a profile.
  expect([null, 'finished', 'recommendations'].map(named)).toEqual([undefined, undefined, undefined]);
  expect((['continue', 'later'] as const).map((view) => ordersOf(view)[0]!.label)).toEqual(['Last watched', 'Latest first']);
});
