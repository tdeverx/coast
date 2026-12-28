// "From now on": a show whose new seasons are asked for by themselves. Looked at after a scan of someone's requests, once a day for each show.
import * as v from 'valibot';
import { getSql } from '#lib/server/db/index.js';
import { requireFeature } from '#lib/server/features.js';
import { classifyFailure, diagnosticErrorCode, logDiagnostic } from '#lib/server/diagnostics/index.js';
import { AppError } from '#lib/server/security/errors.js';
import { requestMedia, requestOptions } from './requests.server';

const uuid = v.pipe(v.string(), v.uuid());
// by hand: a season is announced weeks ahead, so once a day is soon enough, and a few at a time keep the scan short
const every = 20, some = 5;

/** Turns it on or off for a show. */
export async function followShow(userId: string, raw: unknown) {
  await requireFeature(userId, 'requests');
  const { mediaId, on, instanceId, is4k } = v.parse(v.object({ mediaId: uuid, on: v.boolean(), instanceId: v.optional(uuid), is4k: v.optional(v.boolean(), false) }), raw), db = getSql();
  if (!on) { await db`delete from request_follows where user_id = ${userId} and media_id = ${mediaId}`; return { follows: false }; }
  const [show] = await db`select 1 from media where id = ${mediaId} and kind = 'show'`;
  const [instance] = await db<{ id: string }[]>`select i.id from provider_instances i join provider_connections c on c.instance_id = i.id and c.user_id = ${userId} and c.status = 'connected'
    where i.provider = 'seerr' and i.enabled and (${instanceId ?? null}::uuid is null or i.id = ${instanceId ?? null}::uuid) order by i.created_at limit 1`;
  if (!show || !instance) throw new AppError(409, 'New seasons of this can’t be asked for.');
  await db`insert into request_follows(user_id, media_id, instance_id, is_4k) values(${userId}, ${mediaId}, ${instance.id}, ${is4k})
    on conflict (user_id, media_id) do update set instance_id = excluded.instance_id, is_4k = excluded.is_4k, checked_at = now()`;
  return { follows: true };
}

/** Seasons that can be asked for and never were by them. One they took back or were refused is not asked for again. */
export const newSeasons = (open: readonly number[], before: readonly number[]) => { const last = Math.max(0, ...before); return open.filter((season) => season > last); };

export async function askNewSeasons(userId: string, instanceId: string, options: typeof requestOptions = requestOptions, ask: typeof requestMedia = requestMedia) {
  const db = getSql(), due = await db<{ mediaId: string; is4k: boolean }[]>`update request_follows set checked_at = now() where (user_id, media_id) in (select user_id, media_id from request_follows
    where user_id = ${userId} and instance_id = ${instanceId} and checked_at < now() - make_interval(hours => ${every}) order by checked_at limit ${some}) returning media_id as "mediaId", is_4k as "is4k"`;
  for (const { mediaId, is4k } of due) try {
    const variant = (await options(userId, mediaId)).find((one) => one.instanceId === instanceId)?.variants[is4k ? 'fourK' : 'standard'];
    if (!variant?.requestable) continue;
    const before = await db<{ seasons: number[] }[]>`select seasons from media_requests where user_id = ${userId} and media_id = ${mediaId}`;
    const here = variant.seasons.filter(({ available, requested, blockedReason }) => available || requested || blockedReason).map(({ number }) => number);
    const seasons = newSeasons(variant.seasons.filter((season) => !season.available && !season.requested && !season.blockedReason).map(({ number }) => number), [...before.flatMap((one) => [...one.seasons]), ...here]);
    if (seasons.length) await ask(userId, { mediaId, instanceId, is4k, seasons, addToWatchlist: false });
  } catch (cause) {
    // No quota left, or Seerr away: it is looked at again tomorrow.
    void logDiagnostic('warn', 'application.failed', { operation: 'requests', stage: 'request-options', provider: 'seerr', failure: classifyFailure(cause), errorCode: diagnosticErrorCode(cause) });
  }
}
