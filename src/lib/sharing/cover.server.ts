import { getSql } from '#lib/server/db/index.js';
import { AppError } from '#lib/server/security/errors.js';
import { streamArtwork } from '#lib/providers/artwork.server.js';
import { streamMusicArtwork } from '#lib/music/artwork.server.js';
import { publicImage } from './presentation.server';
import type { shareViewer } from './service.server';

/** Covers that anyone can see where they are kept, the only addresses a guest is ever handed for a book or a comic. */
const publicCover = (value: string | null) => (value && /^https:\/\/(?:covers\.openlibrary\.org\/b\/id\/\d+-L\.jpg(?:\?default=false)?|comicvine\.gamespot\.com\/a\/uploads\/[A-Za-z0-9_./-]+)$/.test(value) ? value : undefined);

/** What only the new page shows of it: its cover, who made it, and what it is about. An episode has the poster of its show, which gives nothing of it away. */
export async function sharedCover(shareId: string) {
  const [row] = await getSql()<{ kind: string; poster: string | null; cover: string | null; about: string | null; by: string | null; kept: boolean }[]>`
    select w.kind,coalesce(show.poster_path,m.poster_path) as poster,r.cover_url as cover,r.overview as about,
      case when r.id is not null then array_to_string(r.authors[1:2],', ') else (select string_agg(title,', ') from (
        select distinct a.title from music_credits c join music_works a on a.id=c.artist_id where c.work_id=s.work_id order by a.title limit 2) artists) end as by,
      exists(select 1 from provider_items pi join provider_connections c on c.instance_id=pi.instance_id where c.id=s.connection_id and pi.media_id=s.work_id
        and coalesce(pi.snapshot->>'primaryImageTag',pi.snapshot->'artwork'->>'primary','')<>'') as kept
    from playback_shares s join works w on w.id=s.work_id left join media m on m.id=s.work_id left join episodes e on e.media_id=s.work_id
      left join media show on show.id=e.show_id left join reading_works r on r.id=s.work_id where s.id=${shareId}`;
  if (!row) return {};
  const screened = row.kind === 'movie' || row.kind === 'episode';
  return { cover: publicImage(row.poster) ?? publicCover(row.cover) ?? (!screened && row.kept ? '/api/share/cover' : undefined), by: row.by || undefined, about: row.about ?? undefined };
}

/** A cover that only stands in the sender's library, for whoever holds the link to that one thing. */
export async function streamCover(viewer: Awaited<ReturnType<typeof shareViewer>>, request: Request) {
  const [item] = viewer.page !== 'next' ? [] : await getSql()<{ instance: string; item: string }[]>`
    select pi.instance_id as instance,pi.external_id as item from provider_items pi join provider_connections c on c.instance_id=pi.instance_id
    where c.id=${viewer.connection_id} and pi.media_id=${viewer.work_id} and coalesce(pi.snapshot->>'primaryImageTag',pi.snapshot->'artwork'->>'primary','')<>'' order by pi.last_seen_at desc,pi.id limit 1`;
  if (!item || !['track', 'book', 'comic'].includes(viewer.kind)) throw new AppError(404, 'This picture is not here.');
  const picture = viewer.kind === 'track' ? await streamMusicArtwork(viewer.owner_id, viewer.connection_id, item.item, request) : await streamArtwork(viewer.owner_id, item.instance, item.item, 'primary', request);
  const headers = new Headers(picture.headers);
  headers.set('cache-control', 'private, max-age=3600');
  return new Response(picture.body, { status: picture.status, headers });
}
