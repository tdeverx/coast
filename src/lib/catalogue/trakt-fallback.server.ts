import { and, eq, sql } from 'drizzle-orm';
import type { Metadata } from '#lib/providers/contracts.js';
import type { TraktRecord } from '#lib/providers/trakt/adapter.server.js';
import { getDb } from '#lib/server/db/index.js';
import { media, seasons } from '#lib/server/db/schema.js';
import { CatalogueIdentityConflict, ingestMetadata, lockCatalogueIdentities } from './service.server';

type Show = NonNullable<TraktRecord['show']>;
const positive = (id: number) => Number.isSafeInteger(id) && id > 0;
const aliases = (ids: Show['ids']): Record<string,string> => {
  const result: Record<string,string> = {};
  if (ids.imdb && /^tt\d+$/.test(ids.imdb)) result.imdb = ids.imdb;
  if (ids.tvdb && positive(ids.tvdb)) result.tvdb = String(ids.tvdb);
  return result;
};

// A series with no canonical match can still own Trakt watches. Keep the
// corroborating IDs so a later TMDB ingestion can reuse the same Coast ID.
export async function importTraktShow(show: Show) {
  if (show.ids.tmdb != null || !positive(show.ids.trakt) || !show.title.trim()) return null;
  const externalId = String(show.ids.trakt);
  const externalIds = aliases(show.ids);
  return getDb().transaction(async tx => {
    const item = await ingestMetadata({ provider:'trakt', kind:'show', externalId, externalIds,
      title:show.title, runtimeMinutes:show.runtime ?? undefined }, {}, tx);
    // Never adopt an excluded title, a second native identity or a TMDB
    // series via the fallback. Any inserted aliases roll back on conflict.
    const [conflict] = await tx.execute(sql`select 1 from external_ids where media_id=${item.id}
      and (provider in ('tmdb','tmdb:anthology') or (provider='trakt' and external_id<>${externalId}))`);
    if (item.catalogueExcluded || conflict) throw new CatalogueIdentityConflict();
    return item;
  });
}

export async function importTraktChild(showId: string, record: TraktRecord) {
  const { show, season, episode } = record;
  const number = episode?.season ?? season?.number;
  const leaf = episode ?? season;
  if (!show || !leaf || show.ids.tmdb != null || leaf.ids.tmdb != null || !positive(show.ids.trakt) ||
      !positive(leaf.ids.trakt) || number === undefined || !Number.isSafeInteger(number) || number < 0 ||
      (episode && !positive(episode.number))) return null;
  const showKey = String(show.ids.trakt);
  const seasonKey = !episode && season ? String(season.ids.trakt) : showKey + ':season:' + number;
  const episodeKey = episode && String(episode.ids.trakt);
  return getDb().transaction(async tx => {
    const keys = ['trakt:season:' + seasonKey];
    if (episodeKey) keys.push('trakt:episode:' + episodeKey);
    await lockCatalogueIdentities(tx,keys,showId);
    const [root] = await tx.execute(sql`select 1 from media m
      join external_ids x on x.media_id=m.id and x.provider='trakt' and x.external_id=${showKey}
      where m.id=${showId} and m.kind='show' and not m.catalogue_excluded
      and exists(select 1 from metadata_snapshots where media_id=m.id and provider='trakt')
      and not exists(select 1 from external_ids where media_id=m.id and provider='tmdb')`);
    if (!root) return null;
    const [slot] = await tx.select({item:media}).from(seasons).innerJoin(media,eq(media.id,seasons.mediaId))
      .where(and(eq(seasons.showId,showId),eq(seasons.seasonNumber,number)));
    if (slot?.item.catalogueExcluded) throw new CatalogueIdentityConflict();
    const parent = slot && episode ? slot.item : await ingestMetadata({
      provider:'trakt', kind:'season', externalId:seasonKey, seasonNumber:number,
      title:season?.title || (number ? 'Season ' + number : 'Specials'),
    }, {showId,identitiesLocked:true}, tx);
    if (!episode || !episodeKey) {
      const [valid] = await tx.execute(sql`select 1 from seasons s where s.media_id=${parent.id}
        and s.show_id=${showId} and s.season_number=${number}
        and not exists(select 1 from external_ids x where x.media_id=s.media_id
          and x.provider='trakt' and x.external_id ~ '^[0-9]+$' and x.external_id<>${seasonKey})`);
      if (!valid) throw new CatalogueIdentityConflict();
      return parent;
    }
    // A number is placement, never evidence that two episode IDs are the same.
    const [occupied] = await tx.execute(sql`select 1 from episodes e where e.show_id=${showId}
      and e.season_number=${number} and e.episode_number=${episode.number}
      and not exists(select 1 from external_ids x where x.media_id=e.media_id and x.provider='trakt' and x.external_id=${episodeKey})`);
    if (occupied) throw new CatalogueIdentityConflict();
    const item = await ingestMetadata({provider:'trakt',kind:'episode',externalId:episodeKey,
      title:episode.title || 'Episode ' + episode.number,seasonNumber:number,episodeNumber:episode.number,
      runtimeMinutes:episode.runtime ?? undefined}, {showId,seasonId:parent.id,identitiesLocked:true},tx);
    const [placed] = await tx.execute(sql`select 1 from episodes where media_id=${item.id}
      and show_id=${showId} and season_id=${parent.id} and episode_number=${episode.number}`);
    if (item.catalogueExcluded || !placed) throw new CatalogueIdentityConflict();
    return item;
  });
}

// A later explicit TMDB ID is evidence to verify, never a reason to
// renumber the imported children or move their watches to a different show.
export async function attachTmdbShow(showId: string, show: Show, snapshot: Metadata) {
  if (snapshot.kind !== 'show' || snapshot.provider !== 'tmdb' || snapshot.externalId !== String(show.ids.tmdb))
    throw new CatalogueIdentityConflict();
  const ids = { ...snapshot.externalIds, trakt:String(show.ids.trakt) };
  return getDb().transaction(async tx => {
    const root = await ingestMetadata({...snapshot,externalIds:ids}, {identityOnly:true}, tx);
    const [conflict] = await tx.execute(sql`select 1 from external_ids x
      where x.media_id=${showId} and x.external_id<>(${JSON.stringify({...ids,tmdb:snapshot.externalId})}::jsonb ->> x.provider)`);
    if (root.id !== showId || root.catalogueExcluded || conflict) throw new CatalogueIdentityConflict();
    await ingestMetadata(snapshot,{mediaId:showId,identitiesLocked:true},tx);
  });
}
