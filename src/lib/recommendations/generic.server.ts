import * as v from 'valibot';
import { sql, type SQL } from 'drizzle-orm';
import { surePages, topicFilter, topicsFor } from '#lib/catalogue/topics.server.js';
import { isBucket, searchName, topicAt } from '#lib/topics.js';
import { categoryEnabled } from '#lib/experimental.js';
import { workCards } from '#lib/collection/query.server.js';
import { getDb, getSql } from '#lib/server/db/index.js';
import { withReadCancellation } from '#lib/server/db/read-cancellation.js';
import { discoveryTitles } from '#lib/discovery.js';
import { getFeatureConfig } from '#lib/server/features.js';
import { homeLimit } from '#lib/server/auth/home-limits.server.js';
import { PAGE_SIZE, pageNumberSchema, pagination } from '#lib/server/queries/pagination.js';
import { permittedMediaSources } from '#lib/server/queries/media.js';
import { AppError } from '#lib/server/security/errors.js';
import { publicMedia } from '#lib/social/public.server.js';
import { browseRowTitle, catalogueRowTitle, genreRowTitle } from './row-titles';
import { browseVariants, dynamicKinds, type BrowseVariant, type DynamicKind, type DynamicMedium, type DynamicRow, type TopicHere, type TopicRow } from './model';
import { topicRowsOf } from './topic-rows';
import { topicLiking } from './topic-liking.server';
import { saidGenres } from './said-genres.server';
import { readableScoreSql } from '#lib/social/taste-cache.server.js';
import { traitsOf } from '#lib/social/taste-said.js';
import { browseSources, libraryKinds } from './browse-sources.server';
import { kindsByMedium, providerGenreKey, starterGenres, supportsProviderRow } from './row-catalog';
import { providerCards, unseenProviderCards } from './browse-remote.server';
import { rankRows } from './row-ranking';

const samplePerKind = 1000;
/** by hand: how many times as often a genre can count at most, and after how many points of a match it counts twice */
const LEAN = 4, STEP = 12;
const mediumSchema = v.picklist(['screen', 'game', 'music', 'reading']);
const seedSchema = v.pipe(v.string(), v.minLength(1), v.maxLength(64), v.regex(/^[a-zA-Z0-9-]+$/));
const genreSchema = v.pipe(v.string(), v.minLength(1), v.maxLength(100));

async function discoveryScope(userId: string | null, url: URL, signal?: AbortSignal) {
  signal?.throwIfAborted();
  const category = v.parse(mediumSchema, url.searchParams.get('category') ?? 'screen');
  const seed = v.parse(seedSchema, url.searchParams.get('seed') ?? new Date().toISOString().slice(0, 10));
  const config = await getFeatureConfig(userId, getSql());
  signal?.throwIfAborted();
  if (config.libraryOnly && !config.homeParts?.discover || (!userId && category !== 'screen') || !categoryEnabled(config, category))
    throw new AppError(404, 'This discovery medium is unavailable.', 'feature_disabled');
  const kinds = kindsByMedium[category].filter(kind => (kind!=='book' && kind!=='comic') || categoryEnabled(config,kind));
  // The same rows for everyone, leaning to who looks: only when a page asks for it, and only for someone who wants to be suggested things.
  const leans = url.searchParams.get('leans') === 'true' && config.features.personalisation ? userId : null;
  // A managed profile only hears of what its home allows, in what is counted too.
  return { category, seed, kinds, config, leans, limit: await homeLimit(userId, sql`item.id`) };
}

// Discovery ranks catalogue metadata. Account connections only establish
// availability, never preferences, watch history or relevance.
function catalogue(category: DynamicMedium, userId: string | null, limit: SQL | undefined, available: boolean, upcoming = false) {
  const source = () => category === 'screen' && userId
    ? sql`select media_id from (${permittedMediaSources(userId)}) permitted`
    : sql`select a.media_id from availability a join provider_connections c on c.id=a.connection_id
      join provider_instances i on i.id=c.instance_id and i.enabled
      where a.user_id=${userId} and c.user_id=${userId} and c.status='connected' and a.state='available'
      ${category === 'game' ? sql`and i.provider='steam' and a.source_id='steam-owned'` : sql`and i.provider='jellyfin'`}`;
  const titles = category === 'screen' ? sql`select item.id,item.kind,item.release_date from media item
      where (${!!userId} or exists(select 1 from external_ids x where x.media_id=item.id and x.provider in ('tmdb','trakt')))`
    : category === 'game' ? sql`select item.id,'game'::text as kind,item.release_date from games item where true`
    : category === 'music' ? sql`select item.id,item.kind,item.release_date from music_works item where true`
    : sql`select item.id,item.kind,item.release_date from reading_works item where true`;
  return sql`${titles} and ${upcoming ? sql`item.release_date>current_date and item.release_date<=current_date+90`
    : sql`(item.release_date is null or item.release_date<=current_date)`}
    ${available || category === 'music' ? sql`and item.id in (${source()})` : sql``} ${limit ? sql`and ${limit}` : sql``}`;
}

/** Count names after checking the viewer's types, releases and home limits.
 * Deliberate searches may show uncertain labels. Automatic suggestions may not. */
export async function catalogueTopics(userId: string, options: {
  search?: boolean; category?: DynamicMedium; alongside?: Set<string>;
} = {}) {
  const config = await getFeatureConfig(userId);
  if (config.libraryOnly && !config.homeParts?.discover) return [];
  const categories = (options.category ? [options.category] : mediumSchema.options).filter(category => !config.libraryOnly || category === 'screen');
  const lists = await Promise.all(categories.filter(category => categoryEnabled(config, category)).map(async category => {
    const kinds = kindsByMedium[category].filter(kind => kind !== 'comic' && kind !== 'book' || categoryEnabled(config, kind));
    const limit = await homeLimit(userId, sql`item.id`);
    const rows = await getDb().execute<{id:string}>(sql`
      select id from (${catalogue(category, userId, limit, false)}) eligible
      where kind in (${sql.join(kinds.map(kind => sql`${kind}`), sql`,`)})`);
    const labels = await topicsFor(Array.from(rows, row => row.id), category);
    const counts = new Map<string, {category:DynamicMedium;genre:string;total:number}>();
    for (const {pages, certain} of labels.values()) {
      if (options.alongside && !certain.some(name => options.alongside!.has(name))) continue;
      for (const genre of options.search ? pages : certain) {
        if (genre.length > 100) continue;
        const key = genre.toLowerCase(), found = counts.get(key);
        if (found) found.total++;
        else counts.set(key, {category, genre, total:1});
      }
    }
    return [...counts.values()];
  }));
  return lists.flat().sort((a,b) => b.total - a.total || a.genre.localeCompare(b.genre));
}

/** Search needs only the labels. Do not send every title from every library. */
export function searchableTopics(userId: string, signal?: AbortSignal) {
  return withReadCancellation(signal, async () => {
    const topics = await catalogueTopics(userId, {search:true});
    const seen = new Set<string>();
    return topics.flatMap(one => {
      const genre = searchName(one.genre);
      const key = genre.toLowerCase();
      if (seen.has(key)) return [];
      seen.add(key);
      return [genre];
    });
  });
}

/** What someone can play of a genre or a theme, for each kind, and the year of the oldest. Only what they may see counts. */
export function topicHere(userId: string, asked: string, signal?: AbortSignal): Promise<TopicHere> {
  const name = topicAt(v.parse(genreSchema, asked), new URLSearchParams({ exact: isBucket(asked) ? '1' : '' }));
  return withReadCancellation(signal, async () => {
    const config = await getFeatureConfig(userId);
    if (config.libraryOnly) return { here: [] };
    const categories = mediumSchema.options.filter(category => categoryEnabled(config, category));
    const limit = await homeLimit(userId, sql`item.id`);
    const all = (await Promise.all(categories.map(async category => {
      const matches = await topicFilter(category, sql`id`, name), kinds = kindsByMedium[category].filter(kind => kind !== 'comic' && kind !== 'book' || categoryEnabled(config, kind));
      return Array.from(await getDb().execute<{kind:DynamicKind;total:number;since:number|null}>(sql`
        select kind,count(*)::int as total,extract(year from min(release_date))::int as since from (${catalogue(category, userId, limit, true)}) eligible
        where ${matches!} and kind in (${sql.join(kinds.map(kind => sql`${kind}`), sql`,`)}) group by kind`));
    }))).flat(), years = all.flatMap(({since}) => since ?? []);
    return { here: all.map(({kind, total}) => ({kind, total})), since: years.length ? Math.min(...years) : undefined };
  });
}

/** The rows that a genre or a theme is made of, out of the titles the viewer may see. What fits them best comes first. */
export function topicRows(userId: string, asked: string, signal?: AbortSignal): Promise<{ rows: TopicRow[] }> {
  const name = topicAt(v.parse(genreSchema, asked), new URLSearchParams({ exact: isBucket(asked) ? '1' : '' }));
  return withReadCancellation(signal, async () => {
    const config = await getFeatureConfig(userId);
    if (isBucket(name) || config.libraryOnly && !config.homeParts?.discover) return { rows: [] };
    const categories = mediumSchema.options.filter(category => categoryEnabled(config, category) && (!config.libraryOnly || category === 'screen'));
    const limit = await homeLimit(userId, sql`item.id`);
    const liking = config.features.personalisation ? await topicLiking(userId) : undefined;
    const lists = await Promise.all(categories.map(async category => {
      const matches = await topicFilter(category, sql`id`, name);
      const kinds = kindsByMedium[category].filter(kind => kind !== 'comic' && kind !== 'book' || categoryEnabled(config, kind));
      const titles = Array.from(await getDb().execute<{id:string;kind:DynamicKind}>(sql`
        select id,kind from (${catalogue(category, userId, limit, false)}) eligible
        where ${matches!} and kind in (${sql.join(kinds.map(kind => sql`${kind}`), sql`,`)})`));
      const labels = await topicsFor(titles.map(({id}) => id), category);
      const of = (kind?: DynamicKind) => titles.filter(one => !kind || one.kind === kind).map(({id}) => ({ id, pages: labels.has(id) ? surePages(labels.get(id)!) : [] }));
      // Movies and shows are one row, as a theme seldom has enough of each. The other kinds have their own.
      return category === 'screen' ? topicRowsOf(name, of(), liking)
        : kinds.flatMap(kind => topicRowsOf(name, of(kind), liking, true).map(row => ({ ...row, kind: kind as TopicRow['kind'] })));
    }));
    return { rows: lists.flat() };
  });
}

export async function genericFeed(userId: string | null, url: URL, signal?: AbortSignal) {
  const { category, seed, kinds, config, leans, limit } = await discoveryScope(userId, url, signal);
  const selection = sql.join(kinds.map(kind => sql`(${kind}::text)`), sql`, `);
  const [samples, owned, sources] = await Promise.all([getDb().execute<{kind:DynamicKind;ids:string[];upcoming:boolean}>(sql`
    with catalogue as not materialized (${catalogue(category, userId, limit, false)})
    select k.kind, array(select id from catalogue where kind=k.kind order by release_date desc nulls last,id
      limit ${samplePerKind}) as ids, ${category!=='music'} and exists (
        select 1 from (${catalogue(category,userId,limit,false,true)}) future where future.kind=k.kind) as upcoming
    from (values ${selection}) k(kind)`), libraryKinds(userId), browseSources(category,config.enableTrakt)]);
  signal?.throwIfAborted();
  // Count visible titles only, once per subject, before applying the minimum.
  const labels = await topicsFor(samples.flatMap(row => row.ids), category);
  const counts: {kind:DynamicKind; genre:string|null; total:number}[] = [];
  const [liking, said] = leans ? await Promise.all([topicLiking(leans), saidGenres(leans)]) : [];
  for (const {kind, ids} of samples) {
    const many = new Map<string, string[]>();
    for (const id of ids) for (const name of labels.get(id)?.names ?? []) {
      if (name.length <= 100) many.set(name, [...(many.get(name) ?? []), id]);
    }
    for (const [genre, of] of many) if (of.length >= 3 && !said?.unwanted(genre)) {
      // A genre that fits someone counts as if there were more of it, and one that doesn't as if there were less. None goes for that alone.
      const fits = liking ? liking(of, traitsOf({genres:[genre],manual:true})[0] ?? `genre:${genre.toLowerCase()}`) : 0;
      counts.push({kind, genre, total:of.length * Math.min(LEAN, Math.max(1 / LEAN, 2 ** (fits / STEP)))});
    }
  }
  counts.sort((a,b) => b.total - a.total || a.kind.localeCompare(b.kind) || a.genre!.localeCompare(b.genre!));
  counts.splice(24);
  for (const {kind, ids} of samples) if (ids.length) counts.push({kind, genre:null, total:ids.length});
  const rows: (DynamicRow & { weight: number })[] = counts.map(({kind,genre,total}) =>
    genre === null
      ? {key:`catalogue:${kind}`,category,kind,surface:'recommendations',title:catalogueRowTitle(kind),weight:2}
      : {key:`genre:${kind}:${genre}`,category,kind,genre,surface:'genre',reason:'explore',title:catalogueRowTitle(kind,genre),weight:Math.min(12,Math.sqrt(total))});
  for (const kind of kinds) {
    const add = (variant: BrowseVariant, weight: number, genre?: string) => rows.push({
      key:`browse:${variant}:${kind}:${genre??''}`,surface:'browse',category,kind,variant,genre,title:browseRowTitle(kind,variant,genre),weight,
    });
    if (kind!=='album' && owned.has(kind)) {
      add('library',2);
      const genre = counts.find(row=>row.kind===kind && row.genre)?.genre;
      if (genre) add('library',2,genre);
    }
    if (samples.some(row=>row.kind===kind && row.upcoming)) add('upcoming',1);
    for (const variant of ['provider-popular','provider-rated','provider-upcoming'] as const) {
      if (supportsProviderRow(sources,kind,variant)) add(variant,variant==='provider-popular'?4:2);
    }
    const known = counts.filter(row=>row.kind===kind && row.genre).flatMap(row=>providerGenreKey(row.genre!,kind)??[]);
    for (const genre of [...new Set([...known, ...(starterGenres[kind]??[])])].slice(0,4)) {
      if (supportsProviderRow(sources,kind,'provider-genre',genre)) add('provider-genre',3,genre);
    }
  }
  const featured: DynamicRow[] = [];
  const trending = category==='screen' ? sources.screen || !!userId && config.enableRequests && sources.seerr
    : category==='game' ? sources.game : category==='music' ? owned.has('album') : kinds.includes('book');
  const recent = category==='screen' ? sources.tmdb : category==='game' ? sources.game
    : category==='music' ? owned.has('album') : kinds.includes('book') || kinds.includes('comic') && sources.comics;
  if (trending) featured.push({key:'discovery:trending',surface:'discovery',section:'trending',category,title:discoveryTitles.trending});
  if (recent) featured.push({key:'discovery:recent',surface:'discovery',section:'recent',category,title:discoveryTitles.recent});
  return {rows:[...featured,...rankRows(rows,seed).map(({weight,...row})=>row)]};
}

export async function genericRecommendationRows(userId: string | null, feature: 'row' | 'recommendations', url: URL, signal?: AbortSignal) {
  const { category, seed, kinds, leans, limit } = await discoveryScope(userId, url, signal);
  // Only a row about a topic can hold movies and shows together.
  const kind = feature === 'row' && category === 'screen' && !url.searchParams.has('kind') ? undefined : v.parse(v.picklist(dynamicKinds), url.searchParams.get('kind'));
  if (kind && !kinds.includes(kind)) throw new AppError(404, 'This discovery type is unavailable.', 'feature_disabled');
  const also = feature === 'row' && url.searchParams.has('also') ? topicAt(v.parse(genreSchema, url.searchParams.get('also'))) : null;
  const genre = feature === 'row' ? topicAt(v.parse(genreSchema,url.searchParams.get('genre')), url.searchParams) : null;
  const number = v.parse(pageNumberSchema,Number(url.searchParams.get('page')??1));
  const available = url.searchParams.get('available')==='true';
  const {total,items} = await cataloguePage(userId,limit,category,kind ? [kind] : kinds,number,seed,genre,available,false,signal,also,leans);
  return {...pagination(total,number),total,items,title:kind ? catalogueRowTitle(kind,genre) : genreRowTitle(category,genre!)};
}

async function cataloguePage(userId: string | null, limit: SQL | undefined, category: DynamicMedium, kinds: readonly DynamicKind[], number: number, seed: string,
  genre: string | null, available: boolean, upcoming: boolean, signal?: AbortSignal, also?: string | null, leans?: string | null) {
  const matches = await topicFilter(category, sql`id`, genre, also);
  // What someone is done with comes last. The rest is half chance and half how well it fits, as far as Coast is sure of that. What has no match yet stands in the middle.
  const by = sql`md5(${seed}||sample.id::text)`, leaning = leans && genre ? sql`
    left join (select work_id,confidence,percent_rank() over(order by score) as place from user_taste_scores ts
      where ts.user_id=${leans} and ts.score is not null and ${readableScoreSql(leans, sql`ts.revision`)} and ts.work_id in (select id from sample)) fits on fits.work_id=sample.id
    left join tracking_state seen on seen.media_id=sample.id and seen.user_id=${leans}
    order by coalesce(seen.watched or seen.dropped,false),
      ('x'||substr(${by},1,7))::bit(28)::int/268435456.0-(coalesce(fits.place,.5)-.5)*coalesce(fits.confidence,0)/100,sample.id` : undefined;
  const dateOrder = upcoming ? sql`asc` : sql`desc nulls last`;
  const [row] = await getDb().execute<{total:number;ids:string[]}>(sql`
    with catalogue as not materialized (${catalogue(category,userId,limit,available,upcoming)}), sample as materialized (
      select id,release_date from catalogue where kind in (${sql.join(kinds.map(kind => sql`${kind}`), sql`,`)})
      ${matches ? sql`and ${matches}` : sql``}
      order by release_date ${dateOrder},id limit ${samplePerKind}
    ), count as (select count(*)::int as total from sample)
    select total,array(select sample.id from sample
      ${leaning ?? sql`order by case when ${genre}::text is not null then ${by} end,release_date ${dateOrder},sample.id`}
      limit ${PAGE_SIZE} offset (least(${number},greatest(1,ceil(count.total::numeric/${PAGE_SIZE})::int))-1)*${PAGE_SIZE}) as ids from count`);
  signal?.throwIfAborted();
  const items = userId ? await workCards(userId,userId,row.ids) : await publicMedia(row.ids);
  signal?.throwIfAborted();
  return {total:row.total,items};
}

export async function browseRows(userId: string | null, mode: 'generic' | 'personal', url: URL, signal: AbortSignal) {
  const {category,kinds,config,seed,leans,limit} = await discoveryScope(userId,url,signal);
  const kind = v.parse(v.picklist(dynamicKinds),url.searchParams.get('kind'));
  const variant = v.parse(v.picklist(browseVariants),url.searchParams.get('variant'));
  const genre = url.searchParams.has('genre') ? v.parse(genreSchema,url.searchParams.get('genre')) : undefined;
  const number = v.parse(pageNumberSchema,Number(url.searchParams.get('page')??1));
  if (mode==='personal' && (!userId || !config.features.personalisation))
    throw new AppError(403,'Personalisation is turned off.','feature_disabled');
  const personalisedVariant = variant==='provider-genre' || variant==='provider-rated' || variant==='provider-upcoming';
  if (!kinds.includes(kind) || (mode==='personal' && (!genre || !personalisedVariant)) || (!userId && variant==='library')
    || (genre && variant!=='library' && !personalisedVariant))
    throw new AppError(404,'This discovery row is unavailable.','feature_disabled');
  const title = browseRowTitle(kind,variant,genre);
  if (variant==='library' || variant==='upcoming') {
    const {total,items} = await withReadCancellation(signal,()=>cataloguePage(userId,limit,category,[kind],number,seed,genre??null,variant==='library',variant==='upcoming',signal,null,variant==='library'?leans:null));
    return {...pagination(total,number),total,items,title};
  }
  const sources = await withReadCancellation(signal,()=>browseSources(category,config.enableTrakt));
  if (!supportsProviderRow(sources,kind,variant,genre)) throw new AppError(404,'This provider row is unavailable.','feature_disabled');
  const providerItems = await providerCards(userId,kind,variant,genre,signal,sources.igdbId);
  signal.throwIfAborted();
  const items = mode==='personal' && userId ? await withReadCancellation(signal,()=>unseenProviderCards(userId,providerItems)) : providerItems;
  return {page:1,pages:1,total:items.length,items,title};
}
