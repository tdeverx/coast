import * as v from 'valibot';
import { searchMedia } from '#lib/catalogue/service.server.js';
import { rankSearch } from '#lib/search.js';
import { searchDemand, searchSelection } from '#lib/search-selection.js';
import { getFeatureConfig } from '#lib/server/features.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import { mediaViews } from './media';
import { readingSearch, readingSearchInitial, searchPresentations } from './search';

/** What the classic search page finds, as one list. `library` is only what Coast already knows, so it never waits for a provider. */
export async function searchContent(userId: string, url: URL, signal?: AbortSignal): Promise<{ items: ShelfItem[]; failed: boolean }> {
  const scope = v.parse(v.picklist(['library', 'all']), url.searchParams.get('scope') ?? 'all');
  const selection = searchSelection(new URLSearchParams({ q: url.searchParams.get('q') ?? '' }));
  const { query } = selection;
  if (!query) return { items: [], failed: false };
  const demand = searchDemand(selection, await getFeatureConfig(userId));
  const [screen, reading] = await Promise.all([
    demand.watch ? mediaViews(userId, { query, availableFirst: true, limit: 101 }) : [],
    demand.read ? readingSearchInitial(userId, { query }) : undefined,
  ]);
  signal?.throwIfAborted();
  if (scope === 'library') return { items: rankSearch<ShelfItem>([...screen.slice(0, 100), ...(reading?.items ?? [])], query), failed: false };
  let failed = false;
  const missed = () => { signal?.throwIfAborted(); failed = true; return undefined; };
  const [watch, listen, play, read] = await Promise.all([
    demand.watch ? searchMedia(userId, query, screen).catch(missed) : undefined,
    demand.listen ? searchPresentations(userId, 'listen', query, 'all', signal).catch(missed) : undefined,
    demand.play ? searchPresentations(userId, 'play', query, 'all', signal).catch(missed) : undefined,
    demand.read ? readingSearch(userId, { query }, reading, 'complete', signal).catch(missed) : undefined,
  ]);
  return {
    items: rankSearch<ShelfItem>([...(watch?.items ?? screen.slice(0, 100)), ...(listen?.items ?? []), ...(play?.items ?? []), ...(play?.discover ?? []), ...(read?.items ?? reading?.items ?? [])], query),
    failed: failed || !!watch?.providerUnavailable || !!(listen?.failure || play?.failure || read?.failure),
  };
}
