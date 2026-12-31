import { expect, test } from 'bun:test';
import type { SplitShow } from '../src/lib/server/split-shows.server';
import { partOf, trailOf } from '../src/next/settings/backstage/parts';
import { byRoot, placeOf, whyOf } from '../src/next/settings/backstage/splits';
import { placeOf as episodePlace, seasonName } from '../src/next/title/pages';
import { allOf } from '../src/next/title/seasons';
import type { MediaView } from '../src/lib/ui/types';

const link = (root: string, season: number, part: string, own = 1): SplitShow => ({ id: `${root} ${season}`, state: 'linked', shown: 'both', by: 'coast', reason: 'episode-ids', episodes: 7, seasons: own, taken: false,
  root: { id: root, title: root, year: 2022, season }, part: { id: part, title: part, year: 2026, season: own } });

test('links stand under the show they are a season of, in the order of its seasons', () => {
  const all = byRoot([link('Night Court', 4, 'The Return'), link('Tidefall', 2, 'Undertow'), link('Night Court', 3, 'The Late Prince')]);
  expect(all.map(({ title, all }) => [title, all.map(({ part }) => part.title)])).toEqual([['Night Court', ['The Late Prince', 'The Return']], ['Tidefall', ['Undertow']]]);
  expect(placeOf(link('Night Court', 3, 'The Late Prince'))).toBe('Season 3');
  expect(placeOf(link('Night Court', 3, 'The Late Prince', 2))).toBe('Season 3, from its season 2');
  expect(whyOf({ reason: 'episode-ids', taken: true })).toContain('TMDB has this season itself');
});
test('a link has a page in the library part of Backstage, behind the list of all of them', () => {
  expect(partOf('services/split/one')).toBe('library');
  expect(trailOf('services/split')).toEqual(['library', 'services/split']);
  expect(trailOf('services/split/new/show/3')).toEqual(['library', 'services/split', 'services/split/new/show/3']);
});
test('a season that is a title of its own goes by that', () => {
  expect(seasonName(3)).toBe('Season 3');
  expect(seasonName(3, 'The Late Prince')).toBe('The Late Prince');
  expect(episodePlace({ seasonNumber: 3, seasonTitle: 'The Late Prince', episodeNumber: 2 }, true)).toBe('The Late Prince, episode 2');
});
test('the words over a season’s large number don’t say that number again', () => {
  const one = (seasonNumber: number, seasonTitle?: string) => ({ id: `${seasonNumber}`, kind: 'episode', title: 'One', seasonNumber, seasonTitle, episodeNumber: 1, progress: 0, duration: 0 }) as unknown as MediaView;
  expect(allOf([one(1, 'Night Court'), one(2, 'Night Court, season 2'), one(3), one(4, 'The Late Prince, season 2')], []).map(({ season }) => season?.label)).toEqual(['Night Court', 'Night Court', undefined, 'The Late Prince, season 2']);
});
test('the words over a season of another show lead to that show, and to nothing for whoever can’t go there', () => {
  const one = (seasonNumber: number, more: Partial<MediaView> = {}) => ({ id: `${seasonNumber}`, kind: 'episode', title: 'One', seasonNumber, episodeNumber: 1, progress: 0, duration: 0, ...more }) as unknown as MediaView;
  // The last one is only shown as a season, so it has a title and no page.
  const all = [one(1), one(2, { seasonTitle: 'The Late Prince', seasonShowId: 'p' }), one(3, { seasonTitle: 'The Return' })], hrefs = (leads?: boolean) => allOf(all, [], undefined, undefined, leads).map(({ season }) => season?.href);
  expect(hrefs()).toEqual([undefined, '/media/p', undefined]);
  expect(hrefs(false)).toEqual([undefined, undefined, undefined]);
});
