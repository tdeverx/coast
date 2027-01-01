// What Coast already knows of a Jellyfin page. A scan lists everything briefly, then reads only what is new or was saved again since in full.
import { sql } from 'drizzle-orm';
import type { AvailableItem, LibraryPage, PlaybackSource } from '#lib/providers/contracts.js';
import type { JellyfinAdapter } from '#lib/providers/jellyfin/adapter.server.js';
import { getDb } from '#lib/server/db/index.js';

/** by hand: days until everything is read in full again, for what Jellyfin might change without saying so */
export const READ_ALL_DAYS = 7;
type Scope = 'library' | 'user';
export const readAllKind = (scope: Scope) => `jellyfin-${scope}-everything`;

type Filed = { id: string; version: string; sources: Record<string, unknown>[] };
/** What is filed for these items, in the version they say they have. What was unavailable, or had no streams yet, is always read again. */
async function filed(scope: Scope, connectionId: string, instanceId: string, items: AvailableItem[]) {
  const listed = JSON.stringify(Object.fromEntries(items.flatMap(({ id, version }) => version ? [[id, version]] : [])));
  return scope === 'library'
    ? getDb().execute<Filed>(sql`select pi.external_id as id, l.value as version, '[]'::jsonb as sources
        from jsonb_each_text(${listed}::text::jsonb) l join provider_items pi on pi.instance_id=${instanceId} and pi.external_id=l.key
        where pi.snapshot->>'libraryVersion'=l.value and pi.snapshot ? 'libraryHash' and pi.snapshot ? 'catalogueMatch'`)
    : getDb().execute<Filed>(sql`select pi.external_id as id, l.value as version,
          jsonb_agg(a.source || jsonb_build_object('Id', a.source_id) order by a.source_id) as sources
        from jsonb_each_text(${listed}::text::jsonb) l join provider_items pi on pi.instance_id=${instanceId} and pi.external_id=l.key
        join availability a on a.provider_item_id=pi.id and a.connection_id=${connectionId}::uuid and a.media_id=pi.media_id
        where a.source->>'coastVersion'=l.value group by pi.external_id, l.value
        having bool_and(a.state='available' and a.source ? 'MediaStreams' and a.source->>'coastPlaybackState' is distinct from 'pending')`);
}

/** The file as it was filed, without what Coast itself wrote beside it. */
function kept(row: Record<string, unknown>): PlaybackSource {
  const raw = Object.fromEntries(Object.entries(row).filter(([key]) => !key.startsWith('coast')));
  const text = (value: unknown) => typeof value === 'string' && value ? value : undefined, number = (value: unknown) => typeof value === 'number' ? value : undefined;
  return {
    id: String(raw.Id), name: text(raw.Name) ?? text(raw.Container) ?? 'Original', container: text(raw.Container), bitrate: number(raw.Bitrate), directPlay: raw.SupportsDirectPlay === true, directStream: raw.SupportsDirectStream === true, transcoding: raw.SupportsTranscoding === true,
    durationSeconds: number(raw.RunTimeTicks) ? number(raw.RunTimeTicks)! / 10_000_000 : undefined, raw,
    streams: (Array.isArray(raw.MediaStreams) ? raw.MediaStreams as Record<string, unknown>[] : []).flatMap(stream => stream.Type === 'Video' || stream.Type === 'Audio' || stream.Type === 'Subtitle'
      ? [{ index: number(stream.Index)!, type: stream.Type, codec: text(stream.Codec), width: number(stream.Width), height: number(stream.Height) } as PlaybackSource['streams'][number]] : []),
  };
}

/** One page of a whole scan: as complete as if it was read in full. */
export async function readLibraryPage(adapter: JellyfinAdapter, userId: string, scope: Scope, connectionId: string, instanceId: string,
  { offset, since, library }: { offset: number; since?: string; library?: string }): Promise<LibraryPage> {
  const page = await adapter.library(userId, offset, since, scope, undefined, library, true);
  const known = new Map((await filed(scope, connectionId, instanceId, page.items)).map(row => [row.id, row]));
  // Shows and seasons have no files, so for a person the brief listing already says all there is to them.
  const brief = (item: AvailableItem) => scope === 'user' && (item.kind === 'show' || item.kind === 'season');
  const unknown = page.items.filter(item => !known.has(item.id) && !brief(item)).map(item => item.id);
  const full = new Map((await adapter.listed(userId, unknown, scope)).map(item => [item.id, item]));
  if (full.size !== unknown.length) throw new Error('Jellyfin library changed during pagination.');
  return { ...page, items: page.items.map(item => {
    const row = known.get(item.id);
    if (row) return { ...item, known: true, sources: row.sources.map(kept) };
    return full.get(item.id) ?? item;
  }) };
}
