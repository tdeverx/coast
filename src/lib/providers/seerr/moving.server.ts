// How far requests are, straight from Seerr, for a page someone looks at. Only reads. What changed meanwhile is left to the scan, which is asked to look sooner.
import * as v from 'valibot';
import { getSql } from '#lib/server/db/index.js';
import { getFeatureConfig } from '#lib/server/features.js';
import { classifyFailure, diagnosticErrorCode, logDiagnostic } from '#lib/server/diagnostics/index.js';
import { enqueueAction } from '#lib/server/queue/index.js';
import { decryptCredential } from '#lib/server/security/credentials.js';
import { getInstance, instanceTransport } from '#lib/providers/instances.server.js';
import { movesOf, type RequestMoves, type RequestRoom } from '#lib/media/request-pages.js';
import { AppError } from '#lib/server/security/errors.js';
import { sizeOf } from '#lib/server/queries/request-pages.js';
import { SeerrAdapter } from './adapter.server';

// by hand: Seerr looks at its queues once a minute, so asking more often tells nothing new; and as many as anyone waits for at once
const fresh = 15_000, scan = 60_000, most = 12;
type Known = { at: number; moves: Promise<RequestMoves | undefined> };
const known = new Map<string, Known>(), looked = new Map<string, number>();
/** Reads with the server's own key. Whose requests are asked for was settled before, by the rows Coast has of them. */
async function readerOf(instanceId: string) {
  const instance = await getInstance(instanceId, 'seerr');
  if (!instance.credentials) throw new AppError(409, 'Seerr is not configured.');
  const { apiKey } = v.parse(v.object({ apiKey: v.string() }), JSON.parse(await decryptCredential(instance.credentials)));
  return new SeerrAdapter(instanceTransport(instance), apiKey);
}
type Row = { id: string; external: string; instance: string; connection: string | null; seasons: number[]; state: string; has: number };

/** For each of your requests that was let through how far its download is, for those that have one. */
export async function movingRequests(userId: string): Promise<Record<string, RequestMoves>> {
  const { features } = await getFeatureConfig(userId);
  if (!features.requests || !features.screen) return {};
  const all = await getSql()<Row[]>`select r.id, r.external_id as external, r.instance_id as instance, c.id as connection, r.seasons, r.state,
      (select count(distinct e.media_id)::int from episodes e join availability a on a.media_id = e.media_id and a.user_id = r.user_id and a.state = 'available'
        where e.season_number = any(r.seasons) and (e.show_id = r.media_id or e.season_id = r.media_id)) as has
    from media_requests r join provider_instances i on i.id = r.instance_id and i.enabled
      left join provider_connections c on c.instance_id = r.instance_id and c.user_id = r.user_id and c.status = 'connected'
    where r.user_id = ${userId} and r.external_id is not null and r.state in ('approved', 'processing') order by r.created_at desc limit ${most}`;
  const now = Date.now();
  for (const [id, one] of known) if (now - one.at > fresh) known.delete(id);
  const readers = new Map<string, ReturnType<typeof readerOf>>(), found: Record<string, RequestMoves> = {};
  await Promise.all(all.map(async (row) => {
    let one = known.get(row.id);
    if (!one) {
      if (!readers.has(row.instance)) readers.set(row.instance, readerOf(row.instance));
      known.set(row.id, one = { at: now, moves: readers.get(row.instance)!.then((reader) => look(reader, userId, row)) });
    }
    const moves = await one.moves.catch((cause) => {
      void logDiagnostic('warn', 'application.failed', { operation: 'requests', stage: 'request-options', provider: 'seerr', failure: classifyFailure(cause), errorCode: diagnosticErrorCode(cause) });
      return undefined;
    });
    if (moves) found[row.id] = moves;
  }));
  return found;
}
async function look(reader: SeerrAdapter, userId: string, row: Row) {
  const { request, downloads } = await reader.moving(Number(row.external)), status = request.is4k ? request.media?.status4k : request.media?.status;
  // It is there, or someone answered, and Coast hasn't heard: its own scan finds out, and tells whoever asked.
  if ((status === 5 || request.status !== 2) && row.connection && Date.now() - (looked.get(row.connection) ?? 0) > scan) {
    looked.set(row.connection, Date.now());
    await enqueueAction({ userId, connectionId: row.connection, kind: 'seerr.sync', payload: {}, purpose: 'interactive' }).catch(() => {});
  }
  return movesOf(downloads, row.seasons, row.has);
}

/** What a request takes on the disk, about, and how much is free there. */
export async function requestRoom(request: string): Promise<RequestRoom> {
  const [row] = await getSql()<{ mediaId: string; kind: string; is4k: boolean; server: number | null; instance: string }[]>`select r.media_id as "mediaId", m.kind, r.is_4k as "is4k", r.server_id as server, r.instance_id as instance
    from media_requests r join media m on m.id = r.media_id where r.id = ${request}`;
  if (!row) throw new AppError(404, 'This request is no longer there.');
  const kind = row.kind === 'movie' ? 'movie' as const : 'show' as const;
  const [each, free] = await Promise.all([
    sizeOf(row.mediaId, row.is4k),
    readerOf(row.instance).then(async (reader) => reader.freeRoom(kind, row.server ?? (await reader.servers(kind)).find((one) => one.is4k === row.is4k && one.isDefault)?.id ?? 0)).catch(() => undefined),
  ]);
  return { each, free };
}
