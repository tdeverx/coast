// Takes a title away that somebody asked for and nobody watched, files and all, once an admin said yes. It can't be taken back, so
// everything that speaks for keeping it is looked at again right before, here and in Seerr, and whatever isn't clear keeps it.
import { getSql } from '#lib/server/db/index.js';
import { getConfig } from '#lib/server/config.js';
import { requestClaimsQuality, type SeerrAdapter } from './adapter.server';
import { readerOf } from './reader.server';
import { requestIdentity } from './requests.server';

type Sql = ReturnType<typeof getSql>;
type Row = { id: string; title: string; name: string; person: string; instanceId: string; external: string | null; is4k: boolean; seasons: number[]; kind: string; ready: Date; state: string };
const there = (status?: number) => status === 4 || status === 5;
const rowOf = async (db: Sql, request: string) => (await db<Row[]>`select r.id, r.media_id as title, m.title as name, r.user_id as person, r.instance_id as "instanceId", r.external_id as external, r.is_4k as "is4k",
    coalesce(r.seasons, '{}') as seasons, m.kind, coalesce(r.ready_at, r.created_at) as ready, r.state
  from media_requests r join media m on m.id = r.media_id join provider_instances i on i.id = r.instance_id and i.enabled where r.id = ${request}`)[0];

/** Why it stays, by what Coast knows. Nothing when it may go. */
export async function whyStays(request: string, db: Sql = getSql()): Promise<string | undefined> {
  const row = await rowOf(db, request);
  if (!(await getConfig()).enableRequests) return 'Requests are turned off';
  if (!row || row.state !== 'available') return 'The request is no longer there';
  if (!row.external) return 'Seerr doesn’t know this request';
  if (row.kind !== 'movie' && row.kind !== 'show') return 'Seerr can only remove movies and shows';
  const of = db`(t.media_id = ${row.title} or t.media_id in (select media_id from episodes where show_id = ${row.title} or season_id = ${row.title}))`;
  if ((await db`select 1 from tracking_state t where ${of} and t.last_watched_at > ${row.ready} and (t.watched or t.position_seconds > 0 or t.completed_episodes > 0 or t.play_count > 0) limit 1`).length) return 'Somebody watched it';
  if ((await db`select 1 from playback_sessions t where ${of} and t.state <> 'stopped' and t.expires_at > now() limit 1`).length) return 'Somebody is watching it';
  if ((await db`select 1 from media_requests where media_id = ${row.title} and id <> ${row.id} and state in ('pending', 'approved', 'processing', 'available') limit 1`).length) return 'Somebody else asked for it too';
  if ((await db`select 1 from tracking_state t where t.media_id = ${row.title} and t.user_id <> ${row.person} and (t.watchlist or t.favourite) limit 1`).length) return 'Somebody else keeps it for later';
  // Seerr can only take away a whole show. So nothing may be there that wasn't asked for with it, extras included.
  if (row.kind === 'show' && (!row.seasons.length || (await db`select 1 from episodes e join availability a on a.media_id = e.media_id and a.state = 'available'
    where e.show_id = ${row.title} and not (e.season_number = any(${`{${row.seasons.join(',')}}`}::int[])) limit 1`).length)) return 'There is more of this show than was asked for';
}

/** Takes it away, or says why it stays. Doing it again finds it gone and changes nothing. */
export async function takeAway(request: string, { db = getSql(), resolve = readerOf as (instance: string) => Promise<Pick<SeerrAdapter, 'details' | 'removeMovie' | 'manage'>>, began = false }: {
  db?: Sql; resolve?: (instance: string) => Promise<Pick<SeerrAdapter, 'details' | 'removeMovie' | 'manage'>>; /** It was at it already when Coast stopped. */ began?: boolean } = {}): Promise<{ stays?: string }> {
  if (began && (await rowOf(db, request))?.state === 'cancelled') return {};
  const stays = await whyStays(request, db);
  if (stays) return { stays };
  const row = (await rowOf(db, request))!, identity = await requestIdentity(row.title);
  // A season some places keep as a show of its own can't be told apart from the rest of it there.
  if (!identity || identity.season !== null) return { stays: 'Seerr doesn’t know this title' };
  const adapter = await resolve(row.instanceId), { mediaInfo } = await adapter.details(identity.kind, identity.id);
  const has = there(row.is4k ? mediaInfo?.status4k : mediaInfo?.status);
  if (!has && !began) return { stays: 'Seerr has no files of it' };
  if (has) {
    if (!mediaInfo?.id) return { stays: 'Seerr has no files of it' };
    if (mediaInfo.requests.some((one) => String(one.id) !== row.external && requestClaimsQuality(one, row.is4k))) return { stays: 'Somebody else asked for it in Seerr' };
    if (row.kind === 'show' && mediaInfo.seasons.some((one) => there(row.is4k ? one.status4k : one.status) && !row.seasons.includes(one.seasonNumber))) return { stays: 'There is more of this show than was asked for' };
    await adapter.removeMovie(mediaInfo.id, row.is4k);
  }
  // Without the old request it can be asked for again. It is gone either way, so this failing changes nothing about that.
  await adapter.manage(Number(row.external), 'cancel').then(() => db`update media_requests set state = 'cancelled', updated_at = now() where id = ${row.id} and state = 'available'`)
    .catch(() => db`update media_requests set remove_told_at = now() where id = ${row.id}`);
  return {};
}
