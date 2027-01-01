import { sql } from 'drizzle-orm';
import { artworkTypes, type ArtworkType } from '#lib/artwork.js';
import { galleryAsset, sizeOf, type GalleryAsset } from '#lib/media/gallery.js';
import { versionedArtwork } from '#lib/providers/artwork.server.js';
import { providerRowCache } from '#lib/recommendations/provider-read.server.js';
import { getDb } from '#lib/server/db/index.js';
import { jellyfinItemKey } from './paging';
import { getJellyfin } from './connection.server';

type Offered = { type: ArtworkType; url: string; small?: string; width?: number | null; height?: number | null };
const offers = providerRowCache<Offered[]>();
/** One title can be in more than one library, or there twice. */
const most = 4;

/** An address the page can show as it is. Older sources still say http where they have https too. */
export function offeredAsset({ type, url, small, ...size }: Offered, label: string): GalleryAsset | undefined {
  const safe = (address?: string) => {
    try {
      const found = new URL(address ?? '');
      if (found.protocol === 'http:' && !found.port) found.protocol = 'https:';
      return found.protocol === 'https:' && !found.username && !found.password && found.href.length <= 2000 ? found.href : undefined;
    } catch { return undefined; }
  };
  // TMDB has every SVG as a PNG too, and Coast knows its small sizes itself.
  const whole = safe(url)?.replace(/^(https:\/\/image\.tmdb\.org\/t\/p\/)\w+(\/[\w-]+\.)(\w+)$/, (_all, size, file, ending) => `${size}original${file}${ending.toLowerCase() === 'svg' ? 'png' : ending}`);
  if (!whole) return;
  const own = whole.startsWith('https://image.tmdb.org/') || artworkTypes[type].contain;
  // An SVG says how large it was drawn, not how large TMDB's PNG of it is.
  return { ...galleryAsset(own ? whole : safe(small) ?? whole, type, label, 'Jellyfin', whole), ...(/\.svg$/i.test(url) ? {} : sizeOf(size)) };
}

/**
 * Every picture Jellyfin has of a title, and every one its own sources offer for it, as this account gets to them.
 * `failed` hears of each of the two that did not come, so the other still shows.
 */
export async function jellyfinGallery(userId: string, id: string, signal: AbortSignal, failed: () => void): Promise<GalleryAsset[]> {
  // An artist and an audiobook are no items of the library here, so only what is offered for them can be shown.
  const rows = await getDb().execute<{ connection: string; item: string; kind: string; kept: boolean }>(sql`
    select distinct on (connection,item) * from (
      select a.connection_id as connection,i.external_id as item,i.kind,true as kept from availability a join provider_items i on i.id=a.provider_item_id
        where a.user_id=${userId}::uuid and a.media_id=${id}::uuid and a.state='available'
      union all select c.id,m.external_id,'artist',false from music_artists m join provider_connections c on c.instance_id=m.instance_id and c.user_id=${userId}::uuid where m.work_id=${id}::uuid
      union all select h.connection_id,b.cover_item,'audiobook',false from audiobooks b join audiobook_access h on h.audiobook_id=b.id and h.user_id=${userId}::uuid where b.work_id=${id}::uuid and b.cover_item is not null
    ) found where exists(select 1 from provider_connections c join provider_instances p on p.id=c.instance_id where c.id=connection and c.status='connected' and p.enabled and p.provider='jellyfin')
    order by connection,item,kept desc limit ${most}`);
  const stored: GalleryAsset[] = [], offered: GalleryAsset[] = [];
  await Promise.all(Array.from(rows, async ({ connection: connectionId, item, kind, kept }) => {
    const attempt = async (work: () => Promise<void>) => { try { await work(); } catch { signal.throwIfAborted(); failed(); } };
    await attempt(async () => {
      const { adapter, connection, instance } = await getJellyfin(userId, connectionId);
      // What Jellyfin calls the poster of an episode is a still of it.
      const typeOf = (type: ArtworkType) => (kind === 'episode' && type === 'primary' ? 'screenshot' : type), label = (type: ArtworkType) => artworkTypes[type].label;
      await Promise.all([
        kept && attempt(async () => {
          for (const { type, tag, index, ...size } of await adapter.pictures(item, connection.externalUserId!, signal)) stored.push({ ...galleryAsset(versionedArtwork(instance.id, item, type, tag, index), typeOf(type), label(type), 'Jellyfin'), ...sizeOf(size) });
        }),
        attempt(async () => {
          const all = await offers(`${instance.id}:${instance.serverIdentity ?? ''}:${instance.baseUrl}:${jellyfinItemKey(item)}`, signal, upstream => adapter.offeredPictures(item, upstream));
          for (const one of all) { const asset = offeredAsset({ ...one, type: typeOf(one.type) }, label(one.type)); if (asset) offered.push(asset); }
        }),
      ]);
    });
  }));
  return [...stored, ...offered];
}
