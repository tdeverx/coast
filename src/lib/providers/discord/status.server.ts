// Every few seconds: what everyone who asked for it is on, put on their Discord profile. Only what changed goes out, and a
// status that stands is said again before Discord forgets it. What they hid in Coast isn't shown there either.
import { eq, sql } from 'drizzle-orm';
import { getDb } from '#lib/server/db/index.js';
import { discordStatuses } from '#lib/server/db/schema.js';
import { classifyFailure, logDiagnostic } from '#lib/server/diagnostics/index.js';
import { decryptCredential, encryptCredential } from '#lib/server/security/credentials.js';
import { activityOf, sameActivity, type Activity, type On } from './activity';
import { DiscordGone, dropStatus, putStatus } from './api.server';
import { accessOf, discordApp, lostDiscord } from './connection.server';
import { picturesOf, refusePictures } from './picture.server';

/** Minutes until a status that stands is said again. Discord forgets it after twenty. by hand */
const again = 14;
/** Minutes until something that did not work is tried again. by hand */
const waits = [1, 2, 5, 15, 60];
type Row = {
  id: string; user_id: string; /** Their number at Discord. */ discord: string; generation: string; credentials: string | null; token: string | null; shown: Activity | null; old: boolean; failures: number;
  /** Its switches are on and they may be seen. */
  shows: boolean; joins: boolean;
  /** The movie or show whose art stands there. */
  pictured: string | null;
} & { [K in keyof On]: On[K] | null };

/** Everyone with something to say, or something that still stands. The same that friends in Coast would see, without games. */
const everyone = () => getDb().execute<Row>(sql`
  with mine as (
    select c.id, c.user_id, c.external_user_id, c.account_generation, c.settings, i.credentials, i.enabled and c.status='connected' and c.settings->>'statusOn'='true' and not u.disabled and coalesce(u.membership_expires_at>now(),true)
        and coalesce(u.settings->>'activityStatus','automatic')<>'invisible' and coalesce(u.settings#>>'{social,audience}','friends')<>'private' and coalesce(u.settings#>>'{social,sections,presence}','friends')<>'private'
        and coast_feature_enabled(u.id,'presence') as shows,
      coalesce(u.settings#>>'{social,sections,progress}','friends')<>'private' as places,
      u.settings->'social'->'categories' as categories, u.settings->>'activityStatus'='open' and c.settings->>'showJoin' is distinct from 'false' and coast_feature_enabled(u.id,'parties')
        and exists(select 1 from user_presence up where up.user_id=u.id and up.heartbeat_at>now()-interval '90 seconds')
        and not exists(select 1 from synced_participants sp join synced_rooms r on r.id=sp.room_id where sp.user_id=u.id and sp.joined and r.ended_at is null and r.created_at>now()-interval '24 hours' and r.host_id<>u.id) as open
    from provider_connections c join provider_instances i on i.id=c.instance_id join users u on u.id=c.user_id where i.provider='discord'
  ), seen as (
    select user_id, media_id as work_id, 0 as priority, state='paused' as paused, updated_at as at, position_seconds as place, duration_seconds as lasts, media_type='video' as party from playback_sessions
      where share_id is null and expires_at>now() and (state='active' and updated_at>now()-interval '2 minutes' or state='paused' and updated_at>now()-interval '10 minutes')
    union all select b.user_id, b.work_id, 0, false, b.updated_at, null, null, false from reading_sessions b where b.share_id is null and b.closed_at is null and b.expires_at>now() and b.updated_at>now()-interval '2 minutes'
    union all select user_id, work_id, 1, false, created_at, null, null, false from social_checkins where state='active' and expires_at>now()
    union all select c.user_id, s.work_id, 2, false, s.checked_at, null, null, false from social_live_state s join provider_connections c on c.id=s.connection_id join provider_instances i on i.id=c.instance_id
      where c.status='connected' and i.enabled and s.account_generation=c.account_generation and s.work_id is not null and s.expires_at>now()
  )
  select mine.id, mine.user_id, mine.external_user_id as discord, mine.account_generation as generation, mine.credentials, d.token, d.shown, d.sent_at is null or d.sent_at<now()-make_interval(mins=>${again}) as old, coalesce(d.failures,0) as failures,
    mine.shows and now.title is not null as shows, coalesce(mine.open and now.party,false) as joins, now.category, now.title, now."of", now.season, now.episode, now.year, now.art, now.pictured, now.paused, now.start, now."end"
  from mine left join discord_statuses d on d.connection_id=mine.id left join lateral (
    select case when w.category in ('screen','music') then w.category else 'reading' end as category, coalesce(m.title,music.title,b.title) as title,
      case when e.media_id is not null then show.title when music.id is not null then nullif(array_to_string(music.artist_names[1:3],', '),'') when b.id is not null then nullif(array_to_string(b.authors[1:2],', '),'') end as "of",
      e.season_number as season, e.episode_number as episode, m.year, coalesce(show.poster_path,m.poster_path,b.cover_url) as art, coalesce(show.id,m.id) as pictured, s.paused, s.party,
      case when mine.places and s.lasts>0 and s.place is not null then (extract(epoch from s.at)*1000-s.place*1000)::float8 end as start, case when mine.places and s.lasts>0 and s.place is not null then (extract(epoch from s.at)*1000+(s.lasts-s.place)*1000)::float8 end as "end"
    from seen s join works w on w.id=s.work_id left join media m on m.id=w.id left join music_works music on music.id=w.id left join reading_works b on b.id=w.id left join episodes e on e.media_id=w.id left join media show on show.id=e.show_id
    where s.user_id=mine.user_id and mine.shows and w.category<>'game' and coast_category_enabled(mine.user_id,w.category) and coalesce(mine.categories->>w.category,'public')<>'private'
      and mine.settings->>(case when w.category='screen' then 'showScreen' when w.category='music' then 'showMusic' else 'showReading' end) is distinct from 'false'
    order by s.paused, s.priority, s.at desc limit 1) now on true
  where (mine.shows and now.title is not null or d.connection_id is not null) and coalesce(d.waits_until<=now(),true)`);

async function later({ id, failures }: Pick<Row, 'id' | 'failures'>, seconds: number | null, failed = true) {
  // Discord knows how long it needs. by hand: never less than ten seconds, and never more than an hour
  const wait = Math.min(3600, Math.max(10, seconds ?? 0, failed ? waits[Math.min(failures, waits.length - 1)]! * 60 : 0));
  const next = { failures: failed ? failures + 1 : failures, waitsUntil: sql`now()+make_interval(secs=>${wait})` };
  // Someone may have let their account go in between, and then there is nothing to wait for.
  await getDb().execute(sql`insert into discord_statuses(connection_id,failures,waits_until) select id,${next.failures},${next.waitsUntil} from provider_connections where id=${id}
    on conflict(connection_id) do update set failures=excluded.failures, waits_until=excluded.waits_until`);
}
/** Refused for something in it that Discord doesn't take from a server. Asked without, for as long as Coast runs. */
let buttons = true;

async function say(row: Row): Promise<void> {
  const { id, credentials } = row, app = await discordApp({ credentials }), asks = row.joins ? row.discord : undefined;
  const said = (picture?: string) => { const activity = activityOf(row as On, app.clientId, asks, picture); if (!buttons) { delete activity.buttons; delete activity.metadata; } return activity; };
  const pictures = row.shows && row.pictured ? await picturesOf(row.pictured, app.clientId, () => accessOf(id, app)) : {}, { plain: art } = pictures;
  let wanted = row.shows ? said(pictures.made ?? art) : null;
  if (wanted && row.token && !row.old && sameActivity(row.shown, wanted)) return;
  const db = getDb(), standing = row.token ? await decryptCredential(row.token) : null;
  if (!wanted) {
    if (standing) {
      const access = await accessOf(id, app);
      if (!await dropStatus(access, standing) && !await dropStatus(await accessOf(id, app, access), standing) && row.failures < 3) return later(row, null);
    }
    await db.delete(discordStatuses).where(eq(discordStatuses.connectionId, id));
    return;
  }
  let access = await accessOf(id, app), token = standing, put = await putStatus(access, wanted, token);
  if (put.is === 'gone') { access = await accessOf(id, app, access); put = await putStatus(access, wanted, token); }
  // The one that stood may be over.
  if (put.is === 'no' && token) { token = null; put = await putStatus(access, wanted, null); }
  if (put.is === 'no' && pictures.made) {
    wanted = said(art);
    put = await putStatus(access, wanted, null);
    if (put.is === 'up') refusePictures();
  }
  if (put.is === 'no' && wanted.buttons) {
    const { buttons: _, metadata: __, ...plain } = wanted;
    put = await putStatus(access, plain, null);
    if (put.is === 'up') { buttons = false; wanted = plain; }
  }
  if (put.is === 'later') return later(row, put.wait, put.wait === null);
  if (put.is !== 'up') { logDiagnostic('warn', 'application.failed', { operation: 'social', failure: 'http' }); return later(row, null); }
  const kept = await db.execute(sql`insert into discord_statuses(connection_id,token,shown,sent_at,failures,waits_until) select id,${await encryptCredential(put.token)},${JSON.stringify(wanted)}::jsonb,now(),0,now()
    from provider_connections where id=${id} and status='connected' and account_generation=${row.generation}
    on conflict(connection_id) do update set token=excluded.token, shown=excluded.shown, sent_at=excluded.sent_at, failures=0, waits_until=excluded.waits_until returning connection_id`);
  // They let their account go while this was on its way.
  if (!kept.length) await dropStatus(access, put.token);
}

/** Goes through everyone once. */
export async function discordRound(): Promise<void> {
  for (const row of Array.from(await everyone(), (one) => one as Row)) {
    try { await say(row); }
    catch (cause) {
      if (cause instanceof DiscordGone) { await lostDiscord(row.id); continue; }
      logDiagnostic('warn', 'application.failed', { operation: 'social', failure: classifyFailure(cause) });
      await later(row, null).catch(() => {});
    }
  }
}
export const forgetButtons = () => { buttons = true; };

let timer: ReturnType<typeof setInterval> | undefined, going = false;
export function stopDiscord() { clearInterval(timer); timer = undefined; }
export function startDiscord() {
  stopDiscord();
  // by hand: soon enough to look right, and seldom enough for Discord
  timer = setInterval(() => {
    if (going) return;
    going = true;
    void discordRound().catch((cause) => logDiagnostic('warn', 'application.failed', { operation: 'social', failure: classifyFailure(cause) })).finally(() => { going = false; });
  }, 10_000);
  timer.unref?.();
}
