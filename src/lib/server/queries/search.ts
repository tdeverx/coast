import { getFeatureConfig } from '#lib/server/features.js';
import {getDb} from '#lib/server/db/index.js';
import {sql,type SQL} from 'drizzle-orm';
import { heardBy } from '#lib/audiobooks/access.server.js';
import { audiobookCards } from '#lib/audiobooks/query.server.js';
import {presentationSearch} from '#lib/catalogue/overrides/presentation.server.js';
import {workAssessments,workCards} from '#lib/collection/query.server.js';
import { rankSearch, searchFallback, searchScore, searchWords } from '#lib/search.js';
import { musicRow } from './media-rows';
import { searchDocument, searchSql } from './search-ranking';
import { listGames } from '#lib/core/games/service.server.js';
import { listProviders } from '#lib/providers/instances.server.js';
import { searchIgdb } from '#lib/providers/igdb/service.server.js';
import { gameCard } from '#lib/games/presentation.js';
import { providerGameCards } from '#lib/games/presentation.server.js';
import * as v from 'valibot';
import { AppError } from '#lib/server/security/errors.js';
import { ProviderHttpError } from '#lib/server/security/provider-fetch.js';
import { providerApiError } from '#lib/server/security/provider-api-error.js';
import { pageNumberSchema } from '#lib/server/queries/pagination.js';
import { readingProviderConfigured, searchReading } from '#lib/providers/reading.server.js';
import { readingCatalogue, readingCards, readingProviderCards } from '#lib/reading/query.server.js';
import { READING_PROVIDER_PAGE_LIMIT, type ReadingKind, type ReadingMetadata } from '#lib/reading/model.js';
import type { MediaCardPresentation } from '#lib/ui/types.js';

export type ReadingSearchContent = {
  items: MediaCardPresentation[];
  failure: string;
  notice: string;
  truncated: boolean;
  page: number;
  pages: number;
  total: number;
};
const inputSchema = v.object({
  query: v.pipe(v.string(), v.trim(), v.maxLength(200)),
  kind: v.optional(v.picklist(['all', 'book', 'comic']), 'all'),
  page: v.optional(v.pipe(pageNumberSchema, v.maxValue(READING_PROVIDER_PAGE_LIMIT)), 1),
});

/** Local results can render while the route streams its provider search. */
export async function readingSearchInitial(userId: string, raw: unknown): Promise<ReadingSearchContent> {
  const input = v.parse(inputSchema, raw);
  await searchKinds(userId, input.kind);
  const empty = { items: [], failure: '', notice: '', truncated: false, page: input.page, pages: 1, total: 0 };
  if (!input.query) return empty;
  // Local pages remain bounded and appear first. Do not repeat a clamped last page
  // while providers still have more results.
  const local = await readingCatalogue(userId, { kind: input.kind, search: input.query, page: input.page, personal: false });
  const localCards = input.page <= local.pages ? await readingCards(userId, userId, local.items) : [];
  const pages = Math.min(READING_PROVIDER_PAGE_LIMIT, local.pages);
  return { ...empty, items: localCards, total: local.total, pages, truncated: input.page < pages };
}

async function searchKinds(userId: string, kind: 'all' | ReadingKind) {
  const config = await getFeatureConfig(userId);
  const kinds = (['book', 'comic'] as const).filter(value =>
    (kind === 'all' || kind === value) && (value === 'book' ? config.experimentalBooks : config.experimentalComics));
  if (!kinds.length) throw new AppError(404, 'This reading type is unavailable.', 'experimental_disabled');
  return kinds;
}

/** One search combines local metadata and enabled providers; reads never import titles.
 * Routes pass their already-rendered local page to avoid reading it a second time. */
export async function readingSearch(userId: string, raw: unknown, initial?: ReadingSearchContent, stage: 'primary' | 'complete' = 'complete', signal?: AbortSignal): Promise<ReadingSearchContent> {
  signal?.throwIfAborted();
  const input = v.parse(inputSchema, raw);
  const kinds = await searchKinds(userId, input.kind);
  const local = initial ?? await readingSearchInitial(userId, input);
  if (!input.query) return local;
  const empty = { items: [] as ReadingMetadata[], failure: '', notice: '', truncated: false, page: input.page, pages: 1, total: 0 };
  // Open Library also supplies graphic novels/comics; fetch it once, even when Books is disabled.
  const providerKinds: ReadingKind[] = ['book', ...(kinds.includes('comic') ? ['comic' as const] : [])];
  const results = await Promise.all(providerKinds.map(async (kind: ReadingKind) => {
    const label = kind === 'book' ? 'Open Library' : 'Comic Vine';
    try {
      if (!await readingProviderConfigured(kind)) return { ...empty, notice: 'An administrator can connect Comic Vine in Integrations to search comics.' };
      const result = await searchReading(kind, input.query, input.page, stage);
      const pageSize = kind === 'book' ? 20 : 10;
      return {
        ...empty,
        items: result.items,
        total: result.total,
        pages: Math.max(input.page, Math.min(READING_PROVIDER_PAGE_LIMIT, Math.ceil(result.total / pageSize))),
        truncated: result.nextPage !== null,
      };
    } catch (cause) {
      return { ...empty, failure: cause instanceof AppError ? cause.message : cause instanceof ProviderHttpError ? providerApiError(cause).body.error : `${label} search could not be loaded. Please try again.` };
    }
  }));
  signal?.throwIfAborted();
  const cards = await readingProviderCards(userId, results.flatMap(result => result.items).filter(item => kinds.includes(item.kind)));
  signal?.throwIfAborted();
  const current = await getFeatureConfig(userId);
  const admitted = kinds.filter(kind => kind === 'book' ? current.experimentalBooks : current.experimentalComics);
  if (!admitted.length) return { ...local, items: [], failure: 'This reading type is unavailable.', notice: '', truncated: false, pages: 1, total: 0 };
  return {
    ...empty,
    items: rankSearch([...new Map([...local.items, ...cards].filter(item => admitted.includes(item.kind as ReadingKind)).map(item => [item.id, item])).values()], input.query),
    total: results.reduce((total, result) => total + result.total, local.total),
    pages: Math.max(local.pages, ...results.map(result => result.pages)),
    truncated: input.page < READING_PROVIDER_PAGE_LIMIT && (local.truncated || results.some(result => result.truncated)),
    failure: results.map(result => result.failure).filter(Boolean).join(' '),
    notice: results.map(result => result.notice).filter(Boolean).join(' '),
  };
}

type SearchPresentations = {
  items: MediaCardPresentation[];
  discover: MediaCardPresentation[];
  failure: string;
  truncated: boolean;
  /** A service has another page of it. */
  more: boolean;
};
/** Every word is somewhere in it. There is no index over music and audiobooks, and looking for the letters first keeps a large library quick. */
const hasWords = (text: SQL, words: string[]) => sql.join(words.map(word => sql`${text} ilike ${`%${word}%`}`), sql` and `);
/** The music Coast itself knows by that name, without asking any service: what someone can hear, has something with or gave a name of their own, also by who made it. */
export async function knownMusic(userId: string, query: string, kind = 'all') {
  const words=searchWords(query);
  if(!words.length)return {items:[] as MediaCardPresentation[],truncated:false};
  const aliases=presentationSearch(userId,sql`m.id`,query),makers=sql`array_to_string(m.artist_names,' ')`;
  const search=searchSql(query,[searchDocument(sql`m.title`,makers)],[sql`m.title`]);
  const rows=await getDb().execute<{id:string}>(sql`select m.id from music_works m where (${kind}='all' or m.kind=${kind})
    and (${aliases.matches()} or ${hasWords(sql`(m.title || ' ' || ${makers})`,words)} and ${search.matches}
    and exists(select 1 from (select m.id as part union all select c.work_id from music_credits c where m.kind='artist' and c.artist_id=m.id
      union all select r.child_id from media_relationships r where m.kind='album' and r.kind='contains' and r.parent_id=m.id) of_it where
      exists(select 1 from availability a join provider_connections c on c.id=a.connection_id join provider_instances i on i.id=c.instance_id
        where a.user_id=${userId} and c.user_id=${userId} and a.media_id=of_it.part and a.state='available' and c.status='connected' and i.enabled)
      or exists(select 1 from tracking_state t where t.user_id=${userId} and t.media_id=of_it.part)
      or exists(select 1 from ratings r where r.user_id=${userId} and r.media_id=of_it.part)
      or exists(select 1 from music_listens l where l.user_id=${userId} and l.track_id=of_it.part)
      or exists(select 1 from list_items li join lists l on l.id=li.list_id where l.user_id=${userId} and li.media_id=of_it.part)))
    order by greatest(${search.rank},${aliases.rank}) desc,array_position(array['artist','album','track'],m.kind),m.id limit 60`);
  const ids=Array.from(rows).map(row=>row.id);
  const [cards,assessments]=await Promise.all([workCards(userId,userId,ids),workAssessments(userId,userId,ids)]);
  const availability=new Map(assessments.map(row=>[row.id,row.availability]));
  const items=cards.map(item=>({...item,available:['available','partial'].includes(availability.get(('workId' in item?item.workId:undefined)??item.id)??'unknown')}));
  return {items:items as MediaCardPresentation[],truncated:rows.length>=60};
}
/** What someone may hear that is no book Coast knows. It stands among the books by itself, as it does in the library. */
export async function knownHeard(userId: string, query: string) {
  const words=searchWords(query),text=sql`(b.title || ' ' || array_to_string(b.authors,' '))`;
  if(!words.length)return [];
  const rows=await getDb().execute<{id:string}>(sql`select b.id from audiobooks b where b.work_id is null and b.id in (${heardBy(userId)}) and ${hasWords(text,words)} order by b.title,b.id limit 60`);
  return audiobookCards(userId,Array.from(rows,row=>row.id));
}
/** The games Coast itself knows by that name. */
export async function knownGames(userId: string, query: string) {
  const local = await listGames(query,1,{userId,personal:false});
  return {items:local.items.map(item=>gameCard(item)),truncated:local.total > local.items.length};
}
export async function searchPresentations(
  userId: string,
  surface: string,
  query: string,
  kind: string,
  signal?:AbortSignal,
  page = 1
): Promise<SearchPresentations> {
  signal?.throwIfAborted();
  if (!query || surface === 'watch')
    return { items: [], discover: [], failure: '', truncated: false, more: false };
  if (surface === 'listen') {
    const known = await knownMusic(userId, query, kind);
    let result = await musicRow(userId, query, kind as 'all' | 'album' | 'artist' | 'track', 100,false,signal);
    const fallback = searchFallback(query);
    if (!result.items.length && !result.failure && fallback) {
      const broader = await musicRow(userId, fallback, kind as 'all' | 'album' | 'artist' | 'track', 100,false,signal);
      result = { ...broader, items: broader.items.filter(item => searchScore(query, item) >= 550) };
    }
    return { ...result, items: rankSearch([...new Map([...known.items,...result.items].map(item=>[('workId' in item?item.workId:undefined)??item.id,item])).values()] as MediaCardPresentation[], query), discover: [], more: false, truncated: known.truncated || result.items.length >= 100 };
  }
  const local = await knownGames(userId, query);
  const sources = (await listProviders(userId)).filter(
    (source) => source.provider === 'igdb' && source.enabled && source.configured
  );
  const result = await Promise.all(
    sources.map(async (source) => {
      try {
        let response = await searchIgdb(source.id, query, page);
        const fallback = searchFallback(query);
        if (page === 1 && !response.items.length && fallback) {
          const broader = await searchIgdb(source.id, fallback);
          response = { ...broader, items: broader.items.filter(item => searchScore(query, item) >= 550) };
        }
        return {
          items: await providerGameCards(userId,response.items.map(item=>({...item,instanceId:source.id}))),
          failure: '',
          truncated: response.hasMore,
        };
      } catch {
        return {
          items: [],
          failure: `Game discovery from ${source.name} is temporarily unavailable.`,
          truncated: false,
        };
      }
    })
  );
  const localIds=new Set(local.items.map(item=>item.id));
  return {
    items: local.items,
    discover: rankSearch([...new Map(result.flatMap(row=>row.items).filter(item=>!localIds.has(item.id)).map(item=>[item.id,item])).values()], query),
    failure: result
      .map((row) => row.failure)
      .filter(Boolean)
      .join(' '),
    more: result.some((row) => row.truncated),
    truncated: local.truncated || result.some((row) => row.truncated),
  };
}
