import * as v from 'valibot';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { makerLogos } from '#lib/catalogue/maker-facts.server.js';
import { categoryEnabled } from '#lib/experimental.js';
import { workCards, workCardsById } from '#lib/collection/query.server.js';
import { planningData } from '#lib/planning/service.server.js';
import { getDb } from '#lib/server/db/index.js';
import * as s from '#lib/server/db/schema.js';
import { withReadCancellation } from '#lib/server/db/read-cancellation.js';
import { enabledCategories } from '#lib/server/experimental.js';
import { getFeatureConfig, requireFeature } from '#lib/server/features.js';
import { AppError } from '#lib/server/security/errors.js';
import { libraryData } from '#lib/server/queries/library.js';
import { hasPermittedMediaSource, mediaViewsForIds } from '#lib/server/queries/media.js';
import { titlesOf, worldLogos, worldsFor } from '#lib/server/queries/worlds.js';
import { browseSources } from './browse-sources.server';
import { suggested } from '#lib/social/taste-said.server.js';
import { comingUp } from './coming-up.server';
import { interestWorks } from './interests.server';
import { saidGenres } from './said-genres.server';
import { knownKinds } from './known-kinds';
import type { MakerKind } from '#lib/media/makers.js';
import type { AlbumsAnswer, BeforeAnswer, CollectionsAnswer, ComingAnswer, Cover, DecadesAnswer, ItemsAnswer, LovedAnswer, MakersAnswer, NightsAnswer, RatedAnswer, RowMedium, RowPlan, TonightAnswer, WorldsAnswer } from './your-rows';
import { followedFrom } from '#lib/catalogue/show-links.server.js';

const DAY = 86400000, MONTH = 30 * DAY;
/** By hand: for so many days it says all that is on. A longer time says no more than that. */
const FORTNIGHT = 14;
/** Titles that others can be like. A visit shows a few of them. */
const SEEDS = 40;
/** Everything that is not watched. */
const OTHERS = ['music', 'reading', 'game'] as const;
/** A row about fewer than this many is not worth its place. */
const ENOUGH = 3;
const PER_DECADE = 4, COLLECTIONS = 24, COVERS = 3, ALBUMS = 20, MAKERS = 12, WALL = 6, OF_MAKER = 40, IN_TIME = 24, AIRING = 60, NIGHTS = 20, LOVED = 20, LOVES = 4, BEFORE = 20, BEFORES = 3, COMING = 400, WORLDS = 12;
/** In days: how long before it comes out there is time for all of them, and how much of the calendar is asked for at once. */
const AHEAD = 120, LONGEST = 32;
const starsSchema = v.pipe(v.number(), v.minValue(0.5), v.maxValue(5), v.multipleOf(0.5));
const minutesSchema = v.pipe(v.number(), v.integer(), v.minValue(20), v.maxValue(600));
const nameSchema = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(250));
const momentSchema = v.pipe(v.string(), v.isoTimestamp());
const seedSchema = v.pipe(v.string(), v.minLength(1), v.maxLength(64), v.regex(/^[a-zA-Z0-9-]+$/));

type Id = ReturnType<typeof sql>;
/** The rows of For You that are about one person: which there are, and what is in each. */
export async function yourRows(userId: string, row: string, url: URL, signal: AbortSignal) {
  // The plan is about every medium, the rows below it only about movies and shows.
  if (row !== 'plan') await requireFeature(userId, 'screen');
  // Looks elsewhere first, and keeps what it finds.
  if (row === 'coming-up') return comingUp(userId, url, signal);
  return withReadCancellation(signal, async () => {
    switch (row) {
      case 'plan': return rowPlan(userId, signal);
      case 'years': return throughTheYears(userId, v.parse(seedSchema, url.searchParams.get('seed') ?? userId));
      case 'rated': return ratedTitles(userId, v.parse(starsSchema, Number(url.searchParams.get('stars'))));
      case 'albums': return playedAlbums(userId);
      case 'collections': return collectionCovers(userId, signal);
      case 'before': return beforeNext(userId);
      case 'networks': case 'studios': return makerWalls(userId, row);
      case 'network': return ofMaker(userId, 'networks', v.parse(nameSchema, url.searchParams.get('name')));
      case 'studio': return ofMaker(userId, 'studios', v.parse(nameSchema, url.searchParams.get('name')));
      case 'in-time': return inTime(userId, v.parse(minutesSchema, Number(url.searchParams.get('minutes'))), v.parse(seedSchema, url.searchParams.get('seed') ?? userId));
      case 'tonight': return tonight(userId, v.parse(momentSchema, url.searchParams.get('from')), v.parse(momentSchema, url.searchParams.get('to')), { mine: url.searchParams.has('mine') });
      case 'coming': return coming(userId, v.parse(momentSchema, url.searchParams.get('from')), v.parse(momentSchema, url.searchParams.get('to')));
      case 'worlds': return planetWorlds(userId);
      case 'world': return ofWorld(userId, v.parse(nameSchema, url.searchParams.get('id')));
      case 'nights': return partyNights(userId);
      case 'loved': return lovedByFriends(userId);
      default: throw new AppError(404, 'This row was not found.');
    }
  });
}

async function rowPlan(userId: string, signal: AbortSignal): Promise<RowPlan> {
  const config = await getFeatureConfig(userId), db = getDb();
  const personal = config.features.personalisation, screen = config.features.screen;
  // Each medium is asked for on its own: an answer holds so many titles, and whoever watches much would have no games or books in it.
  const mediumsOn = [...(screen ? ['screen' as const] : []), ...OTHERS.filter(medium => categoryEnabled(config, medium))];
  const [all, sources, given, decades, albums, collections, releases, before, networks, studios, nights, loved, worlds] = await Promise.all([
    personal ? Promise.all(mediumsOn.map(medium => interestWorks(userId, medium))).then(lists => lists.flat()) : [],
    browseSources('screen', config.enableTrakt),
    screen ? db.execute<{ value: number }>(sql`
      select r.value from ratings r join media m on m.id=r.media_id and m.kind in ('movie','show') and not m.catalogue_excluded
      where r.user_id=${userId} group by r.value having count(*)>=${ENOUGH} order by r.value desc`) : [],
    screen ? yearsOf(userId, userId) : [],
    categoryEnabled(config, 'music') ? listenedAlbums(userId) : [],
    screen ? libraryData(userId, { kind: 'collection', scope: 'all' }, undefined, signal) : undefined,
    screen && config.features.planning ? planningData(userId, new URL('coast:/?view=releases&category=screen')) : undefined,
    screen ? beforeOf(userId) : [],
    screen ? makersOf(userId, 'networks') : [],
    screen ? makersOf(userId, 'studios') : [],
    screen && config.features.parties ? nightsOf(userId) : [],
    screen && config.features.social ? lovedOf(userId) : [],
    screen ? worldsFor(userId) : [],
  ]);
  signal.throwIfAborted();
  const interests = all.filter(({ category }) => category === 'screen');
  const strength = (work: (typeof interests)[number]) => work.weight * (Date.now() - new Date(work.updated).getTime() < MONTH ? 1.3 : 1);
  const liked = interests.filter(work => work.weight > 0 && work.genres.length && (work.kind === 'movie' || work.kind === 'show'))
    .sort((a, b) => strength(b) - strength(a) || a.id.localeCompare(b.id));
  const others = OTHERS.filter(medium => categoryEnabled(config, medium)).map(medium => ({ medium, works: all.filter(work => work.category === medium && work.weight > 0 && work.kind !== 'track' && (medium !== 'reading' || categoryEnabled(config, work.kind))).sort((a, b) => strength(b) - strength(a) || a.id.localeCompare(b.id)) }));
  const genres = new Map<string, number>();
  for (const work of interests) for (const genre of new Set(work.topics)) if (genre.trim()) genres.set(genre, (genres.get(genre) ?? 0) + strength(work));
  const { unwanted, wanted } = personal ? await saidGenres(userId) : { unwanted: () => false, wanted: [] };
  for (const { category, genre, how } of wanted) if (category === 'screen') genres.set(genre, Math.max(0, genres.get(genre) ?? 0) + 5 * how);
  const chosen = new Map(liked.slice(0, SEEDS).map(work => [work.id, work]));
  const cards = await mediaViewsForIds(userId, [...chosen.keys()]);
  const theirs = await workCardsById(userId, userId, others.flatMap(({ works }) => works.slice(0, SEEDS).map(({ id }) => id)));
  signal.throwIfAborted();
  const media: RowMedium[] = [
    ...(screen ? [{ medium: 'screen' as const, much: liked.length, seeds: [] }] : []),
    // One without a picture cannot have its name cut out of it.
    ...others.map(({ medium, works }) => ({ medium, much: works.length, seeds: works.slice(0, SEEDS).flatMap(({ id, positive }) => { const item = theirs.get(id); return item && (item.poster || item.backdrop) ? [{ item, liked: positive }] : []; }) })),
  ];
  return {
    media: media.sort((a, b) => b.much - a.much),
    picks: personal ? knownKinds(all).filter(kind => categoryEnabled(config, kind === 'movie' || kind === 'show' ? 'screen' : kind === 'album' ? 'music' : kind)) : [],
    social: config.features.social,
    // Its name is cut out of its wide picture, so one without that cannot stand in a title.
    seeds: cards.filter(item => item.backdrop).map(item => ({ item, liked: chosen.get(item.id)!.positive })),
    genres: [...genres].filter(([genre, score]) => score >= ENOUGH && !unwanted(genre)).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5).map(([genre]) => genre),
    popular: screen && sources.screen,
    stars: Array.from(given, row => Number(row.value)),
    years: decades.length >= ENOUGH,
    albums: albums.length >= ENOUGH,
    collections: (collections?.items.length ?? 0) >= ENOUGH,
    releases: (releases?.items.length ?? 0) >= ENOUGH,
    before: before.length,
    networks: Array.from(networks, row => row.name),
    studios: Array.from(studios, row => row.name),
    nights: nights.length >= ENOUGH,
    worlds: worlds.filter(({ have }) => have).length >= ENOUGH,
    loved: loved.length >= ENOUGH,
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
      select max(seen.last_watched_at) from show_episodes e join tracking_state seen on seen.media_id=e.media_id and seen.user_id=${userId} where e.show_id=r.media_id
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
  return {
    items,
    covers: Object.fromEntries(rows.map(row => [row.id, row.ids.flatMap((id: string) => { const card = cards.get(id); return card ? [coverOf(card)] : []; })])),
    counts: Object.fromEntries(rows.map(row => [row.id, row.count])),
  };
}

/** A show counts as followed once you kept, collected, started or saw any of it, until you drop it. `t` is what is known of the show itself. */
const follows = (userId: string, show: Id) => sql`not coalesce(t.dropped,false) and (t.watchlist or t.collected or t.watched or t.position_seconds>0 or t.completed_episodes>0
  or ${show} in ${followedFrom(sql`select other.show_id from tracking_state mine join episodes other on other.media_id=mine.media_id where mine.user_id=${userId} and (mine.watched or mine.position_seconds>0)`, userId)})`;

type Found = { id: string; on: string; minutes: number; all: { id: string; seen: boolean; watched: Date | string | null }[] };
/** Movies you want that come out soon and belong to others, with those of them that you can play and that came before. */
async function moviesBefore(userId: string): Promise<Found[]> {
  const db = getDb(), series = sql`snapshot.raw->'collection'->>'id'`;
  const soon = Array.from(await db.execute<{ id: string; on: string; series: string }>(sql`
    select distinct on (m.release_date,m.id) m.id,m.release_date::text as on,${series} as series from tracking_state t join media m on m.id=t.media_id and m.kind='movie' and not m.catalogue_excluded
    join metadata_snapshots snapshot on snapshot.media_id=m.id and snapshot.provider='tmdb' and ${series} is not null
    where t.user_id=${userId} and t.watchlist and not t.dropped and m.release_date between current_date and current_date+${AHEAD}::int order by m.release_date,m.id limit 10`));
  if (!soon.length) return [];
  const had = Array.from(await db.execute<{ id: string; series: string; minutes: number | null; seen: boolean; watched: Date | string | null }>(sql`
    select ${s.media.id} as id,min(${series}) as series,${s.media.runtimeMinutes} as minutes,coalesce(bool_or(t.watched),false) as seen,max(t.last_watched_at) as watched from ${s.media}
    join metadata_snapshots snapshot on snapshot.media_id=${s.media.id} and snapshot.provider='tmdb' and ${series} in (${sql.join(soon.map(one => sql`${one.series}`), sql`, `)})
    left join tracking_state t on t.media_id=${s.media.id} and t.user_id=${userId}
    where ${and(eq(s.media.kind, 'movie'), eq(s.media.catalogueExcluded, false), hasPermittedMediaSource(userId))} and ${s.media.releaseDate}<current_date
    group by ${s.media.id} order by ${s.media.releaseDate},${s.media.id}`));
  const told = new Set<string>();
  return soon.flatMap(({ id, on, series }): Found[] => {
    const all = had.filter(one => one.series === series).slice(-BEFORE).map(({ id, minutes, seen, watched }) => ({ id: id as string, minutes: minutes as number | null, seen: seen as boolean, watched: watched as Date | string | null }));
    if (all.length < ENOUGH || told.has(series)) return [];
    told.add(series);
    return [{ id, on, all, minutes: all.reduce((sum, one) => sum + (one.seen ? 0 : one.minutes ?? 0), 0) }];
  });
}
/** Shows you follow that come back soon with another season, with the episodes before it that you can play and have not seen. */
async function showsBefore(userId: string): Promise<Found[]> {
  const db = getDb();
  const soon = Array.from(await db.execute<{ id: string; on: string; season: number }>(sql`
    select back.* from (
      select distinct on (e.show_id) e.show_id as id,m.release_date::text as on,e.season_number as season from show_episodes e join media m on m.id=e.media_id and not m.catalogue_excluded
      join media show on show.id=e.show_id and not show.catalogue_excluded left join tracking_state t on t.media_id=e.show_id and t.user_id=${userId}
      where e.episode_number=1 and e.season_number>1 and m.release_date between current_date and current_date+${AHEAD}::int and ${follows(userId, sql`e.show_id`)}
      order by e.show_id,m.release_date
    ) back order by back.on,back.id limit 10`));
  if (!soon.length) return [];
  const left = Array.from(await db.execute<{ id: string; show: string; season: number; minutes: number | null }>(sql`
    select ${s.media.id} as id,e.show_id as show,e.season_number as season,${s.media.runtimeMinutes} as minutes from ${s.media} join show_episodes e on e.media_id=${s.media.id}
    left join tracking_state t on t.media_id=${s.media.id} and t.user_id=${userId}
    where e.show_id in (${sql.join(soon.map(one => sql`${one.id}`), sql`, `)}) and e.season_number>0 and not coalesce(t.watched,false)
      and ${and(eq(s.media.catalogueExcluded, false), hasPermittedMediaSource(userId))}
    order by e.season_number,e.episode_number,${s.media.id}`));
  return soon.flatMap(({ id, on, season }): Found[] => {
    const all = left.filter(one => one.show === id && one.season < season);
    return all.length < ENOUGH ? [] : [{ id, on, minutes: all.reduce((sum, one) => sum + (one.minutes ?? 0), 0), all: all.slice(0, BEFORE).map(one => ({ id: one.id, seen: false, watched: null })) }];
  });
}
async function beforeOf(userId: string) {
  return (await Promise.all([moviesBefore(userId), showsBefore(userId)])).flat().sort((a, b) => a.on.localeCompare(b.on) || a.id.localeCompare(b.id)).slice(0, BEFORES);
}
async function beforeNext(userId: string): Promise<BeforeAnswer> {
  const found = await beforeOf(userId);
  const cards = new Map((await mediaViewsForIds(userId, [...new Set(found.flatMap(({ id, all }) => [id, ...all.map(one => one.id)]))])).map(item => [item.id, item]));
  return { all: found.flatMap(({ id, on, minutes, all }) => {
    const next = cards.get(id);
    return next ? [{ next, on, minutes, items: all.flatMap(one => cards.get(one.id) ?? []), watched: Object.fromEntries(all.filter(one => one.seen).map(one => [one.id, one.watched ? new Date(one.watched).toISOString() : null])) }] : [];
  }) };
}

type Makers = MakerKind;
/** The first one that whoever knows the title best names. */
const makerOf = (media: Id, of: Makers) => sql`(
  select nullif(named.${sql.raw(of === 'networks' ? 'network' : 'studio')},'') from title_makers named join metadata_snapshots snapshot on snapshot.media_id=named.work_id and snapshot.id=named.snapshot_id
  where named.work_id=${media} and named.${sql.raw(of === 'networks' ? 'network' : 'studio')} is not null
  order by (snapshot.provider='tmdb') desc,snapshot.updated_at desc,snapshot.id limit 1
)`;
export const networkOf = (show: Id) => sql`coalesce(${makerOf(show, 'networks')},(select nullif(btrim(named.network),'') from shows named where named.media_id=${show}))`;
/** A show has a network, a movie has a studio. */
const madeBy = (of: Makers) => (of === 'networks' ? networkOf(sql`${s.media.id}`) : makerOf(sql`${s.media.id}`, of));
const playable = (userId: string, of: Makers) => and(eq(s.media.kind, of === 'networks' ? 'show' : 'movie'), eq(s.media.catalogueExcluded, false), hasPermittedMediaSource(userId));
/** What you can play, by who made it, the one with most of it first. */
async function makersOf(userId: string, of: Makers) {
  return getDb().execute<{ name: string; many: number; ids: string[] }>(sql`
    with owned as materialized (select ${s.media.id} as id,${madeBy(of)} as name from ${s.media} where ${playable(userId, of)}
    ), ordered as (select id,name,row_number() over(partition by name order by md5(name||id::text),id) as place from owned where name is not null)
    select name,count(*)::int as many,array_agg(id order by place) filter(where place<=${WALL}) as ids from ordered group by name having count(*)>=${ENOUGH} order by count(*) desc,name limit ${MAKERS}`);
}
export const coverOf = ({ id, poster, backdrop, artwork, artworkSources, available, canOpen }: Cover): Cover => ({ id, poster, backdrop, artwork, artworkSources, available, canOpen });
async function makerWalls(userId: string, of: Makers): Promise<MakersAnswer> {
  const rows = Array.from(await makersOf(userId, of));
  const [views, logos] = await Promise.all([mediaViewsForIds(userId, rows.flatMap(row => row.ids)), makerLogos(of, rows.map(({ name, ids }) => ({ name, covers: ids })))]);
  const cards = new Map(views.map(item => [item.id, item]));
  return { makers: rows.map(({ name, many, ids }) => ({ name, many, logo: logos.get(name), covers: ids.flatMap((id: string) => { const card = cards.get(id); return card ? [coverOf(card)] : []; }) })) };
}
async function ofMaker(userId: string, of: Makers, name: string): Promise<ItemsAnswer> {
  const rows = await getDb().execute<{ id: string }>(sql`
    select ${s.media.id} as id from ${s.media} where ${playable(userId, of)} and ${madeBy(of)}=${name}
    order by ${s.media.year} desc nulls last,${s.media.id} limit ${OF_MAKER}`);
  return { items: await mediaViewsForIds(userId, Array.from(rows, row => row.id)) };
}

async function planetWorlds(userId: string): Promise<WorldsAnswer> {
  const all = (await worldsFor(userId)).filter(({ have }) => have).slice(0, WORLDS);
  const [views, logos] = await Promise.all([mediaViewsForIds(userId, all.flatMap(({ ids }) => ids)), worldLogos(userId, all)]);
  const cards = new Map(views.map(item => [item.id, item]));
  return { worlds: all.map(({ id, name, have, picture, ids }) => ({ id, name, have, logo: logos.get(id), picture, covers: ids.flatMap(one => { const card = cards.get(one); return card ? [coverOf(card)] : []; }) })) };
}
async function ofWorld(userId: string, id: string): Promise<ItemsAnswer> {
  return { items: await mediaViewsForIds(userId, (await titlesOf(userId, id, OF_MAKER)).ids) };
}

/** Movies you can play and have not seen that are over within so many minutes. Those that take the time you have come first, others in another order with another seed. */
async function inTime(userId: string, minutes: number, seed: string): Promise<ItemsAnswer> {
  const rows = await getDb().execute<{ id: string }>(sql`
    select ${s.media.id} as id from ${s.media} left join tracking_state t on t.media_id=${s.media.id} and t.user_id=${userId}
    where ${and(eq(s.media.kind, 'movie'), eq(s.media.catalogueExcluded, false), hasPermittedMediaSource(userId))} and ${s.media.runtimeMinutes} between 40 and ${minutes}
      and not coalesce(t.watched,false) and not coalesce(t.dropped,false)
    order by (${s.media.runtimeMinutes}>=${minutes}-45) desc,md5(${seed}||${s.media.id}::text),${s.media.id} limit ${IN_TIME}`);
  return { items: await suggested(userId, await mediaViewsForIds(userId, Array.from(rows, row => row.id))) };
}

/** What is on television between two moments, as far as its hour is known. Trakt's calendar names it. `mine`: only the shows you follow. */
export async function tonight(userId: string, from: string, to: string, { network, mine = false }: { network?: string; mine?: boolean } = {}): Promise<TonightAnswer> {
  const rows = Array.from(await getDb().execute<{ id: string; at: Date | string; network: string }>(sql`
    with airing as materialized (
      select snapshot.media_id as id,min((snapshot.raw->>'firstAiredAt')::timestamptz) as at from metadata_snapshots snapshot
      where snapshot.provider='trakt' and snapshot.raw->>'firstAiredAt'>=${new Date(new Date(from).getTime() - 86400000).toISOString().slice(0, 10)} and snapshot.raw->>'firstAiredAt'<=${new Date(new Date(to).getTime() + 86400000).toISOString().slice(0, 10)}
      group by snapshot.media_id
    ), named as (
      select airing.id,airing.at,${networkOf(sql`e.show_id`)} as network from airing join episodes e on e.media_id=airing.id join media m on m.id=e.show_id and not m.catalogue_excluded
      left join tracking_state t on t.media_id=e.show_id and t.user_id=${userId}
      where airing.at>=${from}::timestamptz and airing.at<${to}::timestamptz and ${mine ? follows(userId, sql`e.show_id`) : sql`true`}
    ) select * from named where network is not null and (${network ?? null}::text is null or network=${network ?? null}) order by at,network,id limit ${AIRING * Math.min(FORTNIGHT, Math.max(1, Math.ceil((Date.parse(to) - Date.parse(from)) / DAY)))}`));
  const cards = new Map((await mediaViewsForIds(userId, rows.map(row => row.id))).map(item => [item.id, item]));
  return { airing: rows.flatMap(({ id, at, network }) => { const item = cards.get(id); return item ? [{ network, at: new Date(at).toISOString(), item }] : []; }) };
}

/**
 * What you follow between two moments: episodes, movies, and what else is switched on. By its hour where Trakt's calendar has it, and else by the day it comes out.
 * Which day that is where someone lives, only they know, so one more on both sides comes along. A show stands for itself only while none of its episodes is known.
 */
async function coming(userId: string, from: string, to: string): Promise<ComingAnswer> {
  const start = Date.parse(from), end = Date.parse(to), day = (at: number) => new Date(at).toISOString().slice(0, 10);
  if (end <= start || end - start > LONGEST * DAY) throw new AppError(400, 'Choose at most a month.');
  const config = await requireFeature(userId, 'planning');
  type Found = { id: string; at: string | null; on: string | null; network: string | null };
  const [found] = await getDb().execute<{ next: Date | string | null; all: Found[] }>(sql`
    with aired as materialized (
      select snapshot.media_id as id,min((snapshot.raw->>'firstAiredAt')::timestamptz) as at from metadata_snapshots snapshot
      where snapshot.provider='trakt' and snapshot.raw->>'firstAiredAt'>=${day(start - DAY)} group by snapshot.media_id
    ), soon as materialized (
      -- Whatever could still be out in time, so the rest of the catalogue is never opened.
      select id from aired union select id from media where release_date>=${day(start - DAY)}::date union select id from games where release_date>=${day(start - DAY)}::date
      union select id from music_works where release_date>=${day(start - DAY)}::date union select id from reading_works where release_date>=${day(start - DAY)}::date
    ), dated as (
      select w.id,w.kind,aired.at,coalesce(m.release_date,g.release_date,a.release_date,b.release_date) as on from soon join works w on w.id=soon.id
      left join media m on m.id=w.id left join games g on g.id=w.id left join music_works a on a.id=w.id left join reading_works b on b.id=w.id left join aired on aired.id=w.id
      where w.kind in ('movie','show','episode','game','album','book','comic') and not coalesce(m.catalogue_excluded,false) and ${enabledCategories(sql`w.category`, config)}
        and (aired.at>=${from}::timestamptz or aired.at is null and coalesce(m.release_date,g.release_date,a.release_date,b.release_date)>=${day(start - DAY)}::date)
    ), mine as materialized (
      select dated.*,coalesce(dated.at,dated.on::timestamptz) as when_out,coalesce(e.show_id,case when dated.kind='show' then dated.id end) as show_id from dated left join episodes e on e.media_id=dated.id left join media show on show.id=e.show_id left join tracking_state t on t.media_id=coalesce(e.show_id,dated.id) and t.user_id=${userId}
      where case when e.show_id is not null then not show.catalogue_excluded and ${follows(userId, sql`e.show_id`)}
        else coalesce(t.watchlist and not t.dropped,false) or exists(select 1 from reading_progress kept where kept.user_id=${userId} and kept.work_id=dated.id and kept.state='planned') end
        and (dated.kind<>'show' or not exists(select 1 from episodes other where other.show_id=dated.id))
    )
    select (select min(when_out) from mine where when_out>=${to}::timestamptz) as next,
      coalesce((select jsonb_agg(jsonb_build_object('id',id,'at',at,'on',"on",'network',case when show_id is not null then ${networkOf(sql`near.show_id`)} end) order by when_out,id) from (select * from mine where at<${to}::timestamptz or at is null and "on"<=${day(end + DAY)}::date order by when_out,id limit ${COMING}) near),'[]'::jsonb) as all`);
  const all: Found[] = found!.all;
  const cards = await workCardsById(userId, userId, all.map(({ id }) => id));
  return { next: found!.next ? new Date(found!.next).toISOString() : null, coming: all.flatMap(({ id, at, on, network }) => { const item = cards.get(id); return item ? [{ ...(at ? { at: new Date(at).toISOString() } : { on: on! }), ...(network && { network }), item }] : []; }) };
}

/** Parties you were at with someone else, whether their room is still there or only what was kept of it. */
async function nightsOf(userId: string) {
  return getDb().execute<{ id: string; at: Date | string; media: string; people: { username: string; avatar: string | null }[] }>(sql`
    with nights as (
      select room_id as id,user_id,media_id,started_at from party_nights
      union
      select r.id,p.user_id,r.media_id,r.created_at from synced_rooms r join synced_participants p on p.room_id=r.id and p.heartbeat_at is not null where r.ended_at is not null and r.media_id is not null
    ), mine as (select nights.* from nights join media m on m.id=nights.media_id and not m.catalogue_excluded where nights.user_id=${userId})
    select mine.id,mine.started_at as at,mine.media_id as media,jsonb_agg(jsonb_build_object('username',u.username,'avatar',case when social_visible(u.id,${userId}::uuid,'details') then u.settings->'profile'->>'avatar' end) order by u.username) as people
    from mine join nights other on other.id=mine.id and other.user_id<>mine.user_id join users u on u.id=other.user_id and not u.disabled
    group by mine.id,mine.started_at,mine.media_id order by mine.started_at desc,mine.id limit ${NIGHTS}`);
}
async function partyNights(userId: string): Promise<NightsAnswer> {
  if (!(await getFeatureConfig(userId)).features.parties) return { nights: [] };
  const rows = Array.from(await nightsOf(userId));
  const cards = new Map((await mediaViewsForIds(userId, [...new Set(rows.map(row => row.media))])).map(item => [item.id, item]));
  return { nights: rows.flatMap(({ id, at, media, people }) => { const item = cards.get(media); return item ? [{ id, at: new Date(at).toISOString(), item, with: people }] : []; }) };
}

/** What friends gave at least four stars and you have not seen. Only what each of them shows you counts. */
async function lovedOf(userId: string) {
  return getDb().execute<{ id: string; people: { username: string; avatar: string | null }[] }>(sql`
    with friends as materialized (
      select u.id,u.username,case when social_visible(u.id,${userId}::uuid,'details') then u.settings->'profile'->>'avatar' end as avatar,
        social_visible(u.id,${userId}::uuid,'ratings','screen') as ratings
      from friendships link join users u on u.id=case when link.user_a=${userId}::uuid then link.user_b else link.user_a end
      where ${userId}::uuid in (link.user_a,link.user_b) and link.state='accepted' and not u.disabled and coast_feature_enabled(u.id,'social')
    ), loves as (
      select f.id as friend,r.media_id,r.updated_at as at from friends f join ratings r on r.user_id=f.id where f.ratings and r.value>=${LOVES}
    )
    select one.media_id as id,jsonb_agg(jsonb_build_object('username',f.username,'avatar',f.avatar) order by one.at desc,f.username) as people
    from loves one join friends f on f.id=one.friend join media m on m.id=one.media_id and m.kind in ('movie','show') and not m.catalogue_excluded
    where not exists(select 1 from tracking_state mine where mine.user_id=${userId} and mine.media_id=m.id and (mine.watched or mine.last_watched_at is not null))
      and not exists(select 1 from ratings mine where mine.user_id=${userId} and mine.media_id=m.id)
      and not exists(select 1 from show_episodes e join tracking_state mine on mine.media_id=e.media_id and mine.user_id=${userId} and mine.watched where e.show_id=m.id)
    group by one.media_id order by count(*) desc,max(one.at) desc,one.media_id limit ${LOVED}`);
}
async function lovedByFriends(userId: string): Promise<LovedAnswer> {
  if (!(await getFeatureConfig(userId)).features.social) return { loved: [] };
  const rows = Array.from(await lovedOf(userId));
  const cards = new Map((await mediaViewsForIds(userId, rows.map(row => row.id))).map(item => [item.id, item]));
  return { loved: rows.flatMap(({ id, people }) => { const item = cards.get(id); return item ? [{ item, by: people }] : []; }) };
}
