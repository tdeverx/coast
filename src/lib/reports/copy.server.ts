// Another copy of a movie: the one that is there goes, files and all, and the same movie is asked for again. Only when an admin says so,
// with that admin's own rights in Seerr. Seerr can only take away a whole movie or a whole show, so a show is left to Sonarr.
import { sql } from 'drizzle-orm';
import { levelOf } from '#lib/auth/admin-areas.js';
import { canRequest, requestClaimsQuality, seerrAllows, SeerrPermission } from '#lib/providers/seerr/adapter.server.js';
import { getSeerr } from '#lib/providers/seerr/connection.server.js';
import { requestIdentity } from '#lib/providers/seerr/requests.server.js';
import type { SessionUser } from '#lib/server/auth/index.js';
import { getConfig } from '#lib/server/config.js';
import { getDb } from '#lib/server/db/index.js';
import { AppError } from '#lib/server/security/errors.js';
import { openStage, type Stage } from './model';
import { list } from './notes.server';
import { step } from './service.server';

/** The Seerr accounts of someone that may take a movie away and ask for it again. */
export const removers = async (userId: string) => (await list<{ instanceId: string; permissions: number }>(getDb(), sql`select c.instance_id as "instanceId", coalesce((c.settings->>'seerrPermissions')::int, 0) as permissions
  from provider_connections c join provider_instances i on i.id = c.instance_id and i.provider = 'seerr' and i.enabled where c.user_id = ${userId} and c.status = 'connected' order by i.created_at, i.id`))
  .filter(({ permissions }) => seerrAllows(permissions, SeerrPermission.MANAGE_REQUESTS) && canRequest(permissions, 'movie'));

export async function anotherCopy(user: SessionUser, reportId: string, resolve: typeof getSeerr = getSeerr): Promise<void> {
  const config = await getConfig();
  if (levelOf(user, config.adminAreas, 'requests') !== 'change') throw new AppError(403, 'Only administrators can do this.');
  if (!config.enableRequests) throw new AppError(403, 'Requests are turned off.', 'feature_disabled');
  const [row] = await list<{ workId: string; kind: string; stage: Stage; instanceId: string | null }>(getDb(), sql`select r.work_id as "workId", w.kind, r.stage, r.seerr_instance_id as "instanceId"
    from title_reports r join works w on w.id = r.work_id where r.id = ${reportId}::uuid`);
  if (!row) throw new AppError(404, 'This report is no longer there.');
  if (row.kind !== 'movie') throw new AppError(409, 'Another copy can only be asked for with a movie.');
  if (!openStage(row.stage)) throw new AppError(409, 'This one is answered already.');
  const all = await removers(user.id), account = all.find(({ instanceId }) => instanceId === row.instanceId) ?? all[0];
  if (!account) throw new AppError(403, 'Your Seerr account can’t remove a movie and ask for it again.');
  const identity = await requestIdentity(row.workId);
  if (!identity) throw new AppError(409, 'Seerr doesn’t know this movie.');
  const { adapter, account: me } = await resolve(user.id, account.instanceId);
  if (!seerrAllows(me.permissions, SeerrPermission.MANAGE_REQUESTS)) throw new AppError(403, 'Your Seerr account can’t remove a movie.');
  const { mediaInfo } = await adapter.details('movie', identity.id);
  // The one everyone watches. The 4K one only when there is no other.
  const is4k = mediaInfo?.status !== 5 && mediaInfo?.status4k === 5;
  if (!mediaInfo?.id || (mediaInfo.status !== 5 && !is4k)) throw new AppError(409, 'Seerr has no copy of this movie to remove.');
  if (!canRequest(me.permissions, 'movie', is4k)) throw new AppError(403, 'Your Seerr account can’t ask for this movie again.');
  // Seerr refuses a second request while an older one stands, and then the movie would be gone with nothing on its way.
  if (mediaInfo.requests.some((request) => requestClaimsQuality(request, is4k))) throw new AppError(409, 'An older request for this movie still stands in Seerr, so it can’t be asked for again. Close that one first. Nothing was removed.');
  await adapter.removeMovie(mediaInfo.id, is4k);
  try {
    await adapter.create({ kind: 'movie', tmdbId: identity.id, is4k, seasons: [] });
  } catch (cause) {
    throw new AppError(502, `The old copy is gone, but asking again didn’t work. Ask for it again yourself. ${cause instanceof Error ? cause.message : ''}`.trim());
  }
  await step(user, reportId, { action: 'look', text: 'Getting another copy' });
}
