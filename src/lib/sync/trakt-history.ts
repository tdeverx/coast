import type { TraktRecord } from '#lib/providers/trakt/adapter.server.js';

type Title = NonNullable<TraktRecord['movie' | 'show' | 'season' | 'episode']>;
export type TraktHistoryTitles = Map<string, Title>;

/** Keep history ordering/event identity, without retaining unused page payloads. */
export function compactTraktHistory(record: TraktRecord, titles: TraktHistoryTitles): TraktRecord {
  const compact: TraktRecord = {};
  for (const key of ['id', 'action', 'watched_at', 'paused_at', 'rated_at', 'collected_at', 'listed_at'] as const)
    if (record[key] !== undefined) Object.assign(compact, { [key]: record[key] });
  for (const kind of ['movie', 'show', 'season', 'episode'] as const) {
    const item = record[kind];
    if (!item) continue;
    // resolveTrakt uses these identity/title fields; year and slug are not read
    // when importing history. Keep nulls and all fields used by leaf resolution.
    const ids = { ...item.ids };
    delete ids.slug;
    const title = { ids } as Title;
    for (const field of ['title', 'runtime', 'season', 'number'] as const)
      if (field in item) Object.assign(title, { [field]: item[field as keyof typeof item] });
    const key = `${kind}:${item.ids.trakt}`;
    const previous = titles.get(key);
    // Changed metadata must remain specific to its source event. The bounded
    // interning table is only an allocation aid, never an identity resolver.
    const shared = previous && JSON.stringify(previous) === JSON.stringify(title) ? previous : title;
    if (shared !== previous) {
      if (!previous && titles.size >= 10_000) titles.clear();
      titles.set(key, shared);
    }
    Object.assign(compact, { [kind]: shared });
  }
  return compact;
}

// The durable ordinal breaks ties. Sort by stable provider identity before
// date so episodes from one season and repeat plays share a bounded write.
export function traktItemKey({ movie, show, season, episode }: TraktRecord) {
  if (movie) return `m:${movie.ids.trakt}:`;
  if (!show) return 'other:';
  const root = `s:${show.ids.trakt}:`;
  if (episode) return root + `${String(episode.season).padStart(6, '0')}:${episode.ids.trakt}:`;
  return root + (season ? `season:${season.number}:` : 'show:');
}

export function historyGroupKey(record: TraktRecord) {
  return traktItemKey(record) + (record.watched_at ?? '');
}

// Keep repeated titles, aliases and oversized episode runs out of parallel
// slices. A resolver can refresh a whole series for just one missing episode.
export function catalogueSlices<T extends {record: TraktRecord}>(
  rows: readonly T[], offset: number, workers: number, recordLimit: number
) {
  const slices: T[][] = [];
  const claimed = new Set<string>();
  while (offset < rows.length && slices.length < workers) {
    const roots = new Set<string>();
    const keys = new Set<string>();
    const start = offset;
    let independent = true;
    while (offset < rows.length && offset - start < recordLimit) {
      const {movie, show} = rows[offset].record;
      const ids = (movie ?? show)?.ids;
      const kind = movie ? 'movie' : 'show';
      roots.add(kind + ':' + ids?.trakt);
      if (roots.size > 40) break;
      if (!ids?.tmdb || !ids.trakt) independent = false;
      for (const provider of ['trakt', 'tmdb', 'imdb', 'tvdb'] as const) {
        const id = ids?.[provider];
        if (id == null) continue;
        const key = kind + ':' + provider + ':' + id;
        if (claimed.has(key)) independent = false;
        keys.add(key);
      }
      offset++;
    }
    if (!independent && slices.length) break;
    slices.push(rows.slice(start, offset));
    if (!independent) break;
    for (const key of keys) claimed.add(key);
  }
  return slices;
}
