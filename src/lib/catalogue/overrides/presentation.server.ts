import { and, eq, inArray, sql, type SQL } from 'drizzle-orm';
import { getDb } from '#lib/server/db/index.js';
import { userMetadataPreferences,metadataOverrides,metadataLocks } from '#lib/server/db/schema.js';
import type {ArtworkImages} from '#lib/artwork.js';
import {comicCoverUrl} from '#lib/reading/cover.js';
import {gameLogoUrl} from '#lib/games/artwork.js';
import { PAGE_SIZE } from '#lib/server/queries/pagination.js';
import type { MediaCardPresentation } from '#lib/ui/types.js';
import { searchDocument, searchSql } from '#lib/server/queries/search-ranking.js';

/** Viewer-owned preferences; never borrow the displayed profile owner's private aliases. */
export async function presentationPreferences(viewerId: string | null, ids: string[]) {
  const result = new Map<string,{title?:string|null;posterPath?:string|null;backdropPath?:string|null;artwork?:ArtworkImages}>();
  const unique = [...new Set(ids)];
  for (let offset = 0; offset < unique.length; offset += PAGE_SIZE) {
    const batch=unique.slice(offset,offset+PAGE_SIZE),db=getDb();
    const [rows,shared,locks]=await Promise.all([
      viewerId?db.select().from(userMetadataPreferences).where(and(eq(userMetadataPreferences.userId,viewerId),inArray(userMetadataPreferences.mediaId,batch))):[],
      db.select().from(metadataOverrides).where(inArray(metadataOverrides.mediaId,batch)),
      db.select().from(metadataLocks).where(inArray(metadataLocks.mediaId,batch)),
    ]);
    for(const id of batch){
      const own=rows.find(row=>row.mediaId===id),global=shared.find(row=>row.mediaId===id);
      if(!own&&!global)continue;
      const values:{title?:string|null;posterPath?:string|null;backdropPath?:string|null;artwork?:ArtworkImages}={artwork:global?.artwork};
      for(const field of ['title','posterPath','backdropPath'] as const)values[field]=!locks.some(lock=>lock.mediaId===id&&lock.field===field)?own?.[field]??global?.[field]:global?.[field];
      result.set(id,values);
    }
  }
  return result;
}
export async function personaliseWorkCards<T extends MediaCardPresentation>(viewerId: string | null, items: T[]): Promise<T[]> {
  const preferences = await presentationPreferences(viewerId, items.flatMap(item => item.workId ? [item.workId] : []));
  return items.map(item => {
    const preference = item.workId ? preferences.get(item.workId) : undefined;
    const logo=preference?.artwork?.logo;
    const art=logo&&item.kind==='game'?{...preference?.artwork,logo:gameLogoUrl(logo)!}:preference?.artwork;
    return preference ? { ...item, title: preference.title ?? item.title, poster: comicCoverUrl(preference.posterPath) ?? item.poster,
      backdrop: preference.backdropPath ?? item.backdrop,artwork:{...item.artwork,...art},logo:art?.logo??item.logo } : item;
  });
}
/** Match private aliases before counts/limits using the existing indexed document. */
export function presentationSearch(viewerId: string | null, id: SQL, query: string) {
  const alias = searchSql(query, [searchDocument(sql`mp.title`)], [sql`mp.title`]);
  return {
    matches: (fallback = false) => viewerId ? sql`${id} in (select mp.media_id from user_metadata_preferences mp where mp.user_id=${viewerId} and ${fallback ? alias.fallback : alias.matches})` : sql`false`,
    rank: viewerId ? sql<number>`coalesce((select ${alias.rank} from user_metadata_preferences mp where mp.user_id=${viewerId} and mp.media_id=${id}),0)` : sql<number>`0`,
  };
}
