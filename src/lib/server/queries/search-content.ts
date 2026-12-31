import * as v from 'valibot';
import { sql } from 'drizzle-orm';
import { localPeople } from '#lib/catalogue/screen-credits.server.js';
import { tmdbArtworkUrl } from '#lib/providers/tmdb/artwork.server.js';
import { searchMedia, searchMediaFurther } from '#lib/catalogue/service.server.js';
import { SEARCH_PAGES, type SearchAnswer, type SearchPerson } from '#lib/search-answer.js';
import { rankSearch } from '#lib/search.js';
import { searchDemand, searchSelection, searchSurfaces, type SearchSurface } from '#lib/search-selection.js';
import { getDb } from '#lib/server/db/index.js';
import { getFeatureConfig } from '#lib/server/features.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import { mediaViews } from './media';
import { knownGames, knownHeard, knownMusic, readingSearch, readingSearchInitial, searchPresentations } from './search';

const inputSchema = v.object({
  scope: v.optional(v.picklist(['library', 'all']), 'all'),
  surface: v.optional(v.picklist(searchSurfaces)),
  page: v.optional(v.pipe(v.string(), v.regex(/^\d{1,2}$/), v.transform(Number), v.minValue(1), v.maxValue(SEARCH_PAGES)), '1'),
});
const idOf = (item: ShelfItem) => ('workId' in item && item.workId) || item.id;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

/** Which of these someone has something with: seen, begun, kept, liked, collected, rated, queued or on one of their lists. Of a show an episode is enough, of an album a song, and of an artist anything they made. */
export async function yoursAmong(userId: string, ids: string[]): Promise<string[]> {
  const known = [...new Set(ids.filter((id) => uuid.test(id)))];
  if (!known.length) return [];
  const rows = await getDb().execute<{ id: string }>(sql`
    with asked as (select value::uuid as id from jsonb_array_elements_text(${JSON.stringify(known)}::text::jsonb)),
    parts as (select id, id as part from asked union all select e.show_id, e.media_id from show_episodes e where e.show_id in (select id from asked)
      union all select r.parent_id, r.child_id from media_relationships r where r.kind='contains' and r.parent_id in (select id from asked) union all select c.artist_id, c.work_id from music_credits c where c.artist_id in (select id from asked))
    select parts.id from parts where exists(select 1 from tracking_state t where t.user_id=${userId} and t.media_id=parts.part
        and (t.watched or t.play_count>0 or t.position_seconds>0 or t.watchlist or t.favourite or t.collected or t.paused or t.dropped or t.last_watched_at is not null))
        or exists(select 1 from music_listens m where m.user_id=${userId} and m.track_id=parts.part)
    union select asked.id from asked where exists(select 1 from ratings r where r.user_id=${userId} and r.media_id=asked.id)
      or exists(select 1 from up_next q where q.user_id=${userId} and q.media_id=asked.id)
      or exists(select 1 from list_items i join lists l on l.id=i.list_id where l.user_id=${userId} and i.media_id=asked.id)
      or exists(select 1 from reading_progress p where p.user_id=${userId} and p.work_id=asked.id)
      or exists(select 1 from audiobook_progress b where b.user_id=${userId} and b.audiobook_id=asked.id)
    union select asked.id from asked join game_playthroughs g on g.user_id=${userId} and coast_game_root(g.game_id)=asked.id`);
  return Array.from(rows, ({ id }) => id);
}

/**
 * What the search of the new interface finds, as one list for each time it asks. `library` is only what Coast already knows, so it never waits for a service.
 * `all` also looks outside, and for one `surface` at a time so a slow service holds up nothing else. `page` goes on from there.
 */
export async function searchContent(userId: string, url: URL, signal?: AbortSignal): Promise<SearchAnswer> {
  const { scope, surface, page } = v.parse(inputSchema, Object.fromEntries(['scope', 'surface', 'page'].flatMap((key) => { const value = url.searchParams.get(key); return value === null ? [] : [[key, value]]; })));
  const selection = searchSelection(new URLSearchParams({ q: url.searchParams.get('q') ?? '' })), { query } = selection;
  if (!query) return { items: [], yours: [], failed: false, more: false };
  const config = await getFeatureConfig(userId), demand = searchDemand(selection, config), wants = (one: SearchSurface) => demand[one] && (!surface || surface === one);
  const missed = (): Part => { signal?.throwIfAborted(); return { items: [], failed: true, more: false }; };
  type Part = { items: ShelfItem[]; people?: SearchPerson[]; failed: boolean; more: boolean };
  const known: Record<SearchSurface, () => Promise<Part>> = {
    watch: async () => {
      const [items, credits] = await Promise.all([
        mediaViews(userId, { query, yoursFirst: true, limit: 100 }),
        localPeople(userId, { text: query.toLowerCase(), limit: 40 }),
      ]);
      const people = credits.map(({ id, name, portrait, title, here }) => ({ id: Number(id), name, portrait: portrait ?? undefined, knownFor: title, here }));
      return { items, people, failed: false, more: false };
    },
    listen: async () => ({ items: (await knownMusic(userId, query)).items, failed: false, more: false }),
    play: async () => ({ items: (await knownGames(userId, query)).items, failed: false, more: false }),
    read: async () => {
      const [read, heard] = await Promise.all([readingSearchInitial(userId, { query }), config.experimentalBooks ? knownHeard(userId, query) : []]);
      return { items: [...read.items, ...heard], failed: false, more: false };
    },
  };
  const beyond: Record<SearchSurface, () => Promise<Part>> = {
    watch: async () => {
      if (page > 1) return { ...await searchMediaFurther(userId, query, page, signal), failed: false };
      const { items, people, providerUnavailable, more } = await searchMedia(userId, query);
      return { items, people, failed: providerUnavailable, more };
    },
    // Music services answer with all they have at once.
    listen: async () => { if (page > 1) return { items: [], failed: false, more: false }; const { items, failure } = await searchPresentations(userId, 'listen', query, 'all', signal); return { items, failed: !!failure, more: false }; },
    play: async () => { const { items, discover, failure, more } = await searchPresentations(userId, 'play', query, 'all', signal, page); return { items: page > 1 ? discover : [...items, ...discover], failed: !!failure, more }; },
    read: async () => { const { items, failure, truncated } = await readingSearch(userId, { query, page }, undefined, 'complete', signal); return { items, failed: !!failure, more: truncated }; },
  };
  // A managed profile that can't ask for anything finds what is in its library, and nothing outside is looked through for it. It can't ask for music or something to read at all.
  const from = (one: SearchSurface) => (scope === 'library' || config.homeOwnerId && !(one === 'watch' && config.features.requests) ? known : beyond)[one];
  // What Coast knows itself has to answer. A service that does not leaves the rest as it is.
  const parts = await Promise.all(searchSurfaces.filter(wants).map((one) => (scope === 'library' ? from(one)() : from(one)().catch(missed))));
  signal?.throwIfAborted();
  const items = rankSearch<ShelfItem>(parts.flatMap(({ items }) => items), query);
  const people = parts.flatMap(part => part.people ?? []).map(one => ({ ...one, portrait: tmdbArtworkUrl(one.portrait, config.cacheTmdbArtwork) ?? undefined }));
  return { items, ...(people.length && { people }), yours: await yoursAmong(userId, items.map(idOf)), failed: parts.some(({ failed }) => failed), more: page < SEARCH_PAGES && parts.some(({ more }) => more) };
}
