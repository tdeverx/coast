import * as v from 'valibot';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { categoryEnabled } from '#lib/experimental.js';
import { workCards } from '#lib/collection/query.server.js';
import { planningData } from '#lib/planning/service.server.js';
import { getDb } from '#lib/server/db/index.js';
import * as s from '#lib/server/db/schema.js';
import { withReadCancellation } from '#lib/server/db/read-cancellation.js';
import { getFeatureConfig, requireFeature } from '#lib/server/features.js';
import { AppError } from '#lib/server/security/errors.js';
import { libraryData } from '#lib/server/queries/library.js';
import { hasPermittedMediaSource, mediaViewsForIds } from '#lib/server/queries/media.js';
import { progressExperimentData } from '#lib/server/queries/progress-experiment.js';
import { showNext } from '#lib/server/queries/show-next.js';
import { browseSources } from './browse-sources.server';
import { interestWorks } from './interests.server';
import type { AlbumsAnswer, CollectionsAnswer, Cover, DecadesAnswer, LeftOffAnswer, RatedAnswer, RowPlan } from './your-rows';

const MONTH = 30 * 86400000;
/** Titles that others can be like. A visit shows a few of them. */
const SEEDS = 12;
/** A row about fewer than this many is not worth its place. */
const ENOUGH = 3;
const PER_DECADE = 4, COLLECTIONS = 24, COVERS = 3, ALBUMS = 20;
const starsSchema = v.pipe(v.number(), v.minValue(0.5), v.maxValue(5), v.multipleOf(0.5));
const seedSchema = v.pipe(v.string(), v.minLength(1), v.maxLength(64), v.regex(/^[a-zA-Z0-9-]+$/));

/** The rows of For You that are about one person: which there are, and what is in each. */
export async function yourRows(userId: string, row: string, url: URL, signal: AbortSignal) {
  await requireFeature(userId, 'screen');
  return withReadCancellation(signal, async () => {
    switch (row) {
      case 'plan': return rowPlan(userId, signal);
      case 'left-off': return leftOff(userId, signal);
      case 'years': return throughTheYears(userId, v.parse(seedSchema, url.searchParams.get('seed') ?? userId));
      case 'rated': return ratedTitles(userId, v.parse(starsSchema, Number(url.searchParams.get('stars'))));
      case 'albums': return playedAlbums(userId);
      case 'collections': return collectionCovers(userId, signal);
      default: throw new AppError(404, 'This row was not found.');
    }
  });
}

async function rowPlan(userId: string, signal: AbortSignal): Promise<RowPlan> {
  const config = await getFeatureConfig(userId), db = getDb();
  const personal = config.features.personalisation;
  const [interests, sources, given, decades, albums, collections, releases] = await Promise.all([
    personal ? interestWorks(userId, 'screen') : [],
    browseSources('screen', config.enableTrakt),
    db.execute<{ value: number }>(sql`
      select r.value from ratings r join media m on m.id=r.media_id and m.kind in ('movie','show') and not m.catalogue_excluded
      where r.user_id=${userId} group by r.value having count(*)>=${ENOUGH} order by r.value desc`),
    yearsOf(userId, userId),
    categoryEnabled(config, 'music') ? listenedAlbums(userId) : [],
    libraryData(userId, { kind: 'collection', scope: 'all' }, undefined, signal),
    config.features.planning ? planningData(userId, new URL('coast:/?view=releases&category=screen')) : undefined,
  ]);
  signal.throwIfAborted();
  const strength = (work: (typeof interests)[number]) => work.weight * (Date.now() - new Date(work.updated).getTime() < MONTH ? 1.3 : 1);
  const liked = interests.filter(work => work.weight > 0 && work.genres.length && (work.kind === 'movie' || work.kind === 'show'))
    .sort((a, b) => strength(b) - strength(a) || a.id.localeCompare(b.id));
  const genres = new Map<string, number>();
  for (const work of interests) for (const genre of new Set(work.genres)) if (genre.trim()) genres.set(genre, (genres.get(genre) ?? 0) + strength(work));
  const chosen = new Map(liked.slice(0, SEEDS).map(work => [work.id, work]));
  const cards = await mediaViewsForIds(userId, [...chosen.keys()]);
  return {
    // Its name is cut out of its wide picture, so one without that cannot stand in a title.
    seeds: cards.filter(item => item.backdrop).map(item => ({ item, liked: chosen.get(item.id)!.positive })),
    genres: [...genres].filter(([, score]) => score >= ENOUGH).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5).map(([genre]) => genre),
    popular: sources.screen,
    stars: Array.from(given, row => Number(row.value)),
    years: decades.length >= ENOUGH,
    albums: albums.length >= ENOUGH,
    collections: collections.items.length >= ENOUGH,
    releases: (releases?.items.length ?? 0) >= ENOUGH,
  };
}

/** A few titles you can play from each decade that has at least two, another few with another seed. */
async function yearsOf(userId: string, seed: string) {
  return getDb().execute<{ decade: number; ids: string[] }>(sql`
    with owned as materialized (
      select ${s.media.id} as id, (${s.media.year}/10)*10 as decade from ${s.media}
      where ${and(inArray(s.media.kind, ['movie', 'show']), eq(s.media.catalogueExcluded, false), hasPermittedMediaSource(userId))} and ${s.media.year}>=1880
    ), ordered as (
      select id,decade,row_number() over(partition by decade order by md5(${seed}||id::text),id) as place,count(*) over(partition by decade) as many from owned
    ) select decade::int as decade,array_agg(id order by place) as ids from ordered where place<=${PER_DECADE} and many>=2 group by decade order by decade`);
}
async function throughTheYears(userId: string, seed: string): Promise<DecadesAnswer> {
  const rows = Array.from(await yearsOf(userId, seed));
  const cards = new Map((await mediaViewsForIds(userId, rows.flatMap(row => row.ids))).map(item => [item.id, item]));
  return { decades: rows.map(row => ({ from: row.decade, items: row.ids.flatMap((id: string) => cards.get(id) ?? []) })).filter(({ items }) => items.length) };
}

async function ratedTitles(userId: string, stars: number): Promise<RatedAnswer> {
  // A show has no date of its own: it was last watched when an episode of it was.
  const rows = Array.from(await getDb().execute<{ id: string; watched: Date | string | null }>(sql`
    select r.media_id as id,coalesce(t.last_watched_at,(
      select max(seen.last_watched_at) from episodes e join tracking_state seen on seen.media_id=e.media_id and seen.user_id=${userId} where e.show_id=r.media_id
    )) as watched
    from ratings r join media m on m.id=r.media_id and m.kind in ('movie','show') and not m.catalogue_excluded
    left join tracking_state t on t.media_id=r.media_id and t.user_id=${userId}
    where r.user_id=${userId} and r.value=${stars} order by watched desc nulls last,r.updated_at desc,r.media_id limit 60`));
  return {
    items: await mediaViewsForIds(userId, rows.map(row => row.id)),
    watched: Object.fromEntries(rows.flatMap(row => row.watched ? [[row.id, new Date(row.watched).toISOString()]] : [])),
  };
}

/** Only what you played yourself, and only with a known date. */
async function listenedAlbums(userId: string) {
  return getDb().execute<{ id: string; plays: number }>(sql`
    select album.id,count(*)::int as plays from music_listens l
    join lateral (
      select w.id from media_relationships r join works w on w.id=r.parent_id and w.kind='album'
      where r.child_id=l.track_id and r.kind='contains' order by r.position,r.parent_id limit 1
    ) album on true
    where l.user_id=${userId} and l.occurred_at_known and l.occurred_at>=now()-interval '30 days'
    group by album.id order by count(*) desc,max(l.occurred_at) desc,album.id limit ${ALBUMS}`);
}
async function playedAlbums(userId: string): Promise<AlbumsAnswer> {
  if (!categoryEnabled(await getFeatureConfig(userId), 'music')) return { items: [], plays: {} };
  const rows = Array.from(await listenedAlbums(userId));
  return { items: await workCards(userId, userId, rows.map(row => row.id)), plays: Object.fromEntries(rows.map(row => [row.id, row.plays])) };
}

async function collectionCovers(userId: string, signal: AbortSignal): Promise<CollectionsAnswer> {
  const { items: all } = await libraryData(userId, { kind: 'collection', scope: 'all' }, undefined, signal);
  const items = all.slice(0, COLLECTIONS);
  if (!items.length) return { items, covers: {}, counts: {} };
  const rows = Array.from(await getDb().execute<{ id: string; ids: string[]; count: number }>(sql`
    with members as (
      select r.parent_id as id,r.child_id,row_number() over(partition by r.parent_id order by r.position,r.child_id) as place
      from media_relationships r join media m on m.id=r.child_id and not m.catalogue_excluded
      where r.kind='collection' and r.parent_id in (${sql.join(items.map(item => sql`${item.id}::uuid`), sql`, `)})
    ) select id,count(*)::int as count,array_agg(child_id order by place) filter(where place<=${COVERS}) as ids from members group by id`));
  signal.throwIfAborted();
  const cards = new Map((await mediaViewsForIds(userId, rows.flatMap(row => row.ids))).map(item => [item.id, item]));
  const cover = ({ id, poster, backdrop, artwork, artworkSources }: Cover): Cover => ({ id, poster, backdrop, artwork, artworkSources });
  return {
    items,
    covers: Object.fromEntries(rows.map(row => [row.id, row.ids.flatMap((id: string) => { const card = cards.get(id); return card ? [cover(card)] : []; })])),
    counts: Object.fromEntries(rows.map(row => [row.id, row.count])),
  };
}

/** The show you watched last that has another episode ready for you, from around that episode. */
async function leftOff(userId: string, signal: AbortSignal): Promise<LeftOffAnswer> {
  for (const view of ['continue', 'next'] as const) {
    const { items } = await progressExperimentData(userId, { category: 'screen', view, kind: 'show', scope: 'available' }, { preview: true, signal });
    const first = items.find(item => !('href' in item) && (item.kind === 'show' || item.showId));
    if (!first || 'href' in first) continue;
    const showId = first.kind === 'show' ? first.id : first.showId!;
    const [episodes, [show]] = await Promise.all([showNext(userId, showId, undefined, true), mediaViewsForIds(userId, [showId])]);
    const at = episodes.items.findIndex(item => item.id === episodes.focusId);
    if (show?.backdrop && at >= 0 && episodes.items.length >= ENOUGH) return { show, items: episodes.items, at };
  }
  return { show: null, items: [], at: 0 };
}
