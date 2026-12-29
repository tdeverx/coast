import { expect, test } from 'bun:test';
import { TmdbAdapter } from '../src/lib/providers/tmdb/adapter.server';
import type { Airing } from '../src/lib/recommendations/your-rows';
import type { ShelfItem } from '../src/lib/ui/shelves/types';
import type { MediaView } from '../src/lib/ui/types';
import { creditsOf, daysOf, decadeOf, everythingOf, factsOf, inOf, linksOf, roleOf, said, week } from '../src/next/makers/makers';
import { writeAs } from 'coastal/plain';

writeAs('en-GB');

const asked = (answer: unknown) => { const urls: URL[] = []; return { urls, tmdb: new TmdbAdapter(async (path) => { urls.push(new URL(path, 'https://fixture')); return answer; }) }; };
const item = (more: Partial<ShelfItem> = {}) => ({ id: 'a', title: 'Low Tide', kind: 'movie', genres: [], year: 1999, ...more }) as unknown as ShelfItem;

test('TMDB is asked for what a studio or a network made, and says how much there is', async () => {
  const { urls, tmdb } = asked({ results: [{ id: 1, title: 'One', name: 'One' }], total_pages: 900, total_results: 17000 });
  expect(await tmdb.madeBy('movie', 41, 'popular', 3, '2026-12-27')).toMatchObject({ items: [{ kind: 'movie', externalId: '1' }], pages: 500, total: 17000 });
  await tmdb.madeBy('show', 49, 'newest', 1, '2026-12-27'); await tmdb.madeBy('show', 49, 'rated', 1, '2026-12-27');
  expect(urls.map(({ pathname }) => pathname)).toEqual(['/3/discover/movie', '/3/discover/tv', '/3/discover/tv']);
  expect(Object.fromEntries(urls[0]!.searchParams)).toMatchObject({ with_companies: '41', page: '3', sort_by: 'popularity.desc', include_adult: 'false' });
  expect(Object.fromEntries(urls[1]!.searchParams)).toMatchObject({ with_networks: '49', sort_by: 'first_air_date.desc', 'first_air_date.lte': '2026-12-27' });
  expect(urls[2]!.searchParams.get('vote_count.gte')).toBe('100');
});
test('someone with several jobs on a title is there once', async () => {
  const { tmdb } = asked({ cast: [{ id: 1, name: 'Ada', character: 'June' }], crew: [{ id: 2, name: 'Ben', job: 'Director' }, { id: 2, name: 'Ben', job: 'Writer' }, { id: 3, name: 'Mila', job: 'Editor' }] });
  const { cast, crew } = await tmdb.people('movie/1');
  expect(cast.map(({ name, character }) => [name, character])).toEqual([['Ada', 'June']]);
  expect(crew.map(({ name }) => name)).toEqual(['Ben', 'Mila']); expect(crew[0]!.character).toContain('Director'); expect(crew[0]!.character).toContain('Writer');
});
test('a card says who they are in it, or the title when that is not known', () => {
  expect(roleOf(item({ captionSubtitle: 'June' }))).toMatchObject({ name: 'June', line: 'Low Tide, 1999' });
  expect(roleOf(item())).toMatchObject({ name: 'Low Tide', line: '1999' }); expect(inOf(item({ captionSubtitle: 'June' }))).toMatchObject({ name: 'Low Tide', line: 'June, 1999' });
});
test('decades have their short name', () => { expect([1990, 2000, 2020].map(said)).toEqual(['90s', '00s', '20s']); expect(decadeOf({ year: 1999 })).toBe(1990); expect(decadeOf({ year: undefined })).toBeUndefined(); });
test('what is said about someone leaves out what is not known', () => {
  expect(factsOf({ department: 'Acting', birthday: '1979-08-07', birthplace: 'Bergen' })).toEqual(['Actor', 'Born 7 August 1979', 'Bergen']);
  expect(factsOf({ department: 'Directing', birthday: '1920-01-01', deathday: '1999-01-01' })).toEqual(['Director', '1920 to 1999']); expect(factsOf({})).toEqual([]);
  expect(linksOf({ id: 5, imdbId: 'nm1' }).map(({ label }) => label)).toEqual(['TMDB', 'IMDb']); expect(linksOf({ id: -5 })).toEqual([]);
});
test('names go into an address whole', () => {
  expect(everythingOf('networks', 'A&E', 'away').path(2)).toBe('makers/networks/titles?name=A%26E&which=away&page=2');
  expect(creditsOf(5, 'played').path(1)).toBe('people/5/credits?department=acting&roles=true&page=1');
});
test('a week starts this morning, and each of its days has a line', () => {
  const now = new Date(2026, 0, 1, 15), { from, to } = week(now), on = (days: number): Airing => ({ network: 'Oak', at: new Date(2026, 0, 1 + days, 20).toISOString(), item: { id: `${days}`, title: 'Part', kind: 'episode', genres: [], poster: '/a.webp', backdrop: '/a.webp', seasonNumber: 1, episodeNumber: 1, showId: `${days}`, showTitle: 'Show', runtimeMinutes: 30 } as unknown as MediaView });
  expect([new Date(from).getHours(), (Date.parse(to) - Date.parse(from)) / 86400000]).toEqual([0, 7]);
  expect(daysOf([on(0), on(1), on(3)], now).map(({ name }) => name)).toEqual(['Today', 'Tomorrow', 'Sunday']);
});
