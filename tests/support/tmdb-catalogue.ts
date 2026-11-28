import { spyOn } from 'bun:test';
import { getDb } from '../../src/lib/server/db';
import { externalIds, metadataSnapshots } from '../../src/lib/server/db/schema';
import { TmdbAdapter } from '../../src/lib/providers/tmdb/adapter.server';
import * as connection from '../../src/lib/providers/tmdb/connection.server';

let nextTmdbId = 780000;

/** A stored TMDB result for suites that exercise sync after catalogue matching. */
export async function seedTmdbCatalogue(items: Array<{
  id: string; kind: 'movie' | 'show' | 'season' | 'episode'; title: string; tmdbId?: string;
}>) {
  const rows = items.map(item => ({ ...item, tmdbId: item.tmdbId ?? String(nextTmdbId++) }));
  const db = getDb();
  await db.insert(externalIds).values(rows.map(item => ({
    provider: 'tmdb', externalId: item.tmdbId, mediaId: item.id, mediaKind: item.kind,
  })));
  await db.insert(metadataSnapshots).values(rows.map(item => ({
    provider: 'tmdb', mediaId: item.id, title: item.title, raw: { externalId: item.tmdbId },
  })));
  return rows;
}

export function mockCatalogueMovieLookup(title: string) {
  return spyOn(connection, 'getTmdb').mockResolvedValue(new TmdbAdapter(async path => {
    const result = /^\/3\/movie\/(\d+)\?/.exec(path);
    if (!result) throw new Error(`Unexpected fixture TMDB request: ${path}`);
    return { id: Number(result[1]), title };
  }));
}
