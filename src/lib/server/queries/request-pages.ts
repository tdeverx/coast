// The pages about requests, read from what Coast keeps. What only Seerr knows, like how far a download is, is asked for apart, so these come at once.
import { getSql } from '../db';
import { AppError } from '../security/errors';
import type { SessionUser } from '../auth';
import { levelOf } from '#lib/auth/admin-areas.js';
import { getConfig } from '../config';
import { requireFeature } from '../features';
import { seerrAllows, SeerrPermission } from '#lib/providers/seerr/adapter.server.js';
import { bumpHours, type FollowMode, type RequestAbout, type RequestEntry, type RequestFollow, type RequestPerson, type RequestsWaiting } from '#lib/media/request-pages.js';
import { ownSeerrSoon } from '#lib/providers/seerr/connection.server.js';
import { comesOf } from '#lib/providers/seerr/bumps.server.js';
import { seasonNeeded } from '#lib/providers/seerr/follows.server.js';
import { habitOf } from '../automations/engine.server';
import { rootSeasons } from '#lib/catalogue/show-links.server.js';
import { asPartOf, mediaViewsForIds } from './media';

// by hand: as long as something that came or was turned down is still news, and more than anyone looks through
const recent = 30, most = 200;
type Row = {
  id: string; mediaId: string; state: RequestEntry['state']; seasons: number[]; is4k: boolean; asked: Date; answered: Date | null; by: string | null; reason: string | null; ready: Date | null;
  sent: boolean; held: string | null; follows: boolean; person: string; name: string; avatar: string | null; next: { seasons?: number[]; is4k?: boolean } | null;
  joined: boolean; home: boolean; bumped: Date | null; bumps: Date; comes: string | null; cancels: boolean; instance: string; external: string | null;
};
const rows = (scope: Bun.SQL.Query<unknown>) => getSql()<Row[]>`
  select r.id, r.media_id as "mediaId", r.state, r.seasons, r.is_4k as "is4k", r.created_at as asked, r.answered_at as answered, r.decline_reason as reason, r.ready_at as ready,
    r.external_id is not null as sent, case when r.home_waits then 'home' else h.why end as held, r.home_waits as home, f.user_id is not null as follows,
    r.joined, r.bumped_at as bumped, greatest(r.created_at, r.bumped_at) + make_interval(hours => ${bumpHours}) as bumps, case when r.state in ('pending', 'approved', 'processing') then ${comesOf()} end as comes, r.instance_id as instance, r.external_id as external,
    r.state = 'approved' and r.external_id is not null and coalesce((c.settings->>'seerrPermissions')::int, 0) & ${SeerrPermission.ADMIN | SeerrPermission.MANAGE_REQUESTS} <> 0 as cancels,
    coalesce(nullif(who.settings#>>'{profile,displayName}', ''), who.username) as by,
    u.id as person, coalesce(nullif(u.settings#>>'{profile,displayName}', ''), u.username) as name, u.settings#>>'{profile,avatar}' as avatar,
    (select a.payload from outbox_actions a where a.user_id = r.user_id and a.kind = 'seerr.manage' and a.state in ('pending', 'running')
      and a.payload->>'requestId' = r.id::text and a.payload->>'action' = 'change' order by a.created_at desc limit 1) as next
  from media_requests r join media m on m.id = r.media_id join users u on u.id = r.user_id left join users who on who.id = r.answered_by
    left join request_holds h on h.request_id = r.id and h.released_at is null
    left join provider_connections c on c.user_id = r.user_id and c.instance_id = r.instance_id and c.status = 'connected'
    left join request_follows f on f.user_id = r.user_id and f.media_id = r.media_id
  where ${scope} order by r.created_at desc, r.id limit ${most}`;

/** `people`: with who asked. `home`: which of them whoever looks answers as the owner of that home. */
async function entries(viewer: string, all: Row[], people = false, home = false): Promise<RequestEntry[]> {
  const items = new Map((await mediaViewsForIds(viewer, [...new Set(all.map(({ mediaId }) => mediaId))], viewer, false, undefined, true)).map((item) => [item.id, item]));
  return all.flatMap((row) => {
    const item = items.get(row.mediaId);
    return item ? [{
      id: row.id, item, state: row.state, seasons: [...row.next?.seasons ?? row.seasons].sort((a, b) => a - b), is4k: row.next?.is4k ?? row.is4k, asked: row.asked.toISOString(),
      answer: row.answered ? { at: row.answered.toISOString(), by: row.by ?? undefined, reason: row.reason ?? undefined } : undefined,
      ready: row.ready?.toISOString(), held: row.held ?? undefined, follows: row.follows, sent: row.sent, joined: row.joined || undefined, cancels: !people && row.cancels || undefined, home: home && row.home || undefined,
      ...(['pending', 'approved', 'processing'].includes(row.state) ? { bumped: row.bumped?.toISOString(), bumps: row.bumps.toISOString(), comes: row.comes === null ? undefined : row.comes || null } : {}), person: people ? { id: row.person, name: row.name, avatar: row.avatar } : undefined,
    }] : [];
  });
}

/** Everything of yours that still moves, what came and you have not begun, and what was turned down and not asked for again. */
export async function ownRequests(userId: string): Promise<RequestEntry[]> {
  const db = getSql();
  return entries(userId, await rows(db`r.user_id = ${userId} and (r.state in ('pending', 'approved', 'processing')
    or r.state = 'available' and r.ready_at > now() - make_interval(days => ${recent}) and not exists (select 1 from tracking_state t where t.user_id = r.user_id and t.media_id = r.media_id
      and (t.watched or t.position_seconds > 0 or t.last_watched_at > r.ready_at))
    or r.state in ('declined', 'failed') and r.updated_at > now() - make_interval(days => ${recent})
      and not exists (select 1 from media_requests later where later.user_id = r.user_id and later.media_id = r.media_id and later.created_at > r.created_at and later.state <> 'cancelled'))`));
}

/** The shows whose seasons ask for themselves, the newest first. */
export async function ownFollows(userId: string): Promise<RequestFollow[]> {
  const all = await getSql()<{ mediaId: string; mode: FollowMode }[]>`select media_id as "mediaId", mode from request_follows where user_id = ${userId} order by created_at desc limit ${most}`;
  const items = new Map((await mediaViewsForIds(userId, all.map(({ mediaId }) => mediaId), userId, false, undefined, true)).map((item) => [item.id, item]));
  return all.flatMap(({ mediaId, mode }) => { const item = items.get(mediaId); return item ? [{ item, mode }] : []; });
}

/** Whether someone gets to everyone's requests, and may answer them. */
async function reach(user: SessionUser) {
  const level = levelOf(user, (await getConfig()).adminAreas, 'requests');
  return { looks: level !== 'hidden', answers: level === 'change' };
}

/** The profiles without an account in someone's home. What those ask for is theirs to answer first. */
const homes = async (owner: string) => (await getSql()<{ id: string }[]>`select p.member_id as id from home_profiles p join users m on m.id = p.member_id where p.owner_id = ${owner}
  and (m.password_hash is null or exists (select 1 from media_requests r where r.user_id = m.id and r.home_waits and r.state = 'pending'))`).map(({ id }) => id);

/** One of them: your own, or anyone's for whoever answers. */
export async function oneRequest(user: SessionUser, id: string): Promise<RequestEntry> {
  const db = getSql(), [row] = await rows(db`r.id = ${id}`), owns = !!row?.home && (await homes(user.id)).includes(row.person);
  // What a profile asks the owner of its home is between those two until there is a yes.
  if (!row || (row.person !== user.id && !owns && (row.home || !(await reach(user)).looks))) throw new AppError(404, 'This request is no longer there.');
  const [entry] = await entries(user.id, [row], row.person !== user.id, owns);
  if (!entry) throw new AppError(404, 'This title is unavailable in your library.');
  return entry;
}

/** What waits for a yes, by who asked. Whoever bumped last comes first, then whoever waits longest. What several people want stands with whoever asked first, and an answer that is about to leave is out already. */
export async function waitingRequests(user: SessionUser): Promise<RequestsWaiting> {
  const [{ looks, answers }, home] = await Promise.all([reach(user), homes(user.id)]), db = getSql();
  if (!looks && !home.length) throw new AppError(403, 'Only administrators can browse all requests.');
  const [all, accounts] = await Promise.all([
    rows(db`r.state = 'pending' and (r.home_waits and r.user_id = any(${`{${home.join(',')}}`}::uuid[]) or ${looks} and (r.external_id is not null or h.request_id is not null)) and not exists (select 1 from outbox_actions a where a.kind = 'seerr.manage' and a.state in ('pending', 'running')
      and a.payload->>'requestId' = r.id::text and a.payload->>'action' <> 'change')`),
    db<{ permissions: number | null }[]>`select (c.settings->>'seerrPermissions')::int as permissions from provider_connections c join provider_instances i on i.id = c.instance_id and i.provider = 'seerr' and i.enabled
      where c.user_id = ${user.id} and c.status = 'connected'`,
  ]);
  // Whoever never asked for anything has no account there yet, though theirs in Jellyfin brings one.
  const brought = answers && !accounts.length ? await Promise.all([...new Set(all.filter(({ home }) => !home).map(({ instance }) => instance))].map((instance) => ownSeerrSoon(user.id, instance))) : [];
  for (const own of brought) if (own) accounts.push({ permissions: Number(own.settings.seerrPermissions) || 0 });
  const may = answers && accounts.some(({ permissions }) => seerrAllows(permissions ?? 0, SeerrPermission.MANAGE_REQUESTS));
  // One request in Seerr has one answer, so everyone who wants it is on one entry, and a bump of any of them counts for it.
  const shared = [...Map.groupBy(all, ({ id, instance, external }) => (external ? `${instance}:${external}` : id)).values()].map((rows) => {
    const first = rows.find(({ joined }) => !joined) ?? rows.at(-1)!;
    return { first: { ...first, bumped: rows.reduce<Date | null>((last, { bumped }) => (bumped && (!last || bumped > last) ? bumped : last), null) }, also: rows.filter((row) => row !== first) };
  });
  const also = new Map(shared.map(({ first, also }) => [first.id, also.map(({ person, name, avatar }) => ({ id: person, name, avatar }))]));
  const known = (await entries(user.id, shared.map(({ first }) => first), true, true)).map((one) => ({ ...one, also: also.get(one.id)!.length ? also.get(one.id) : undefined })).sort((one, other) => Date.parse(other.bumped ?? '') - Date.parse(one.bumped ?? '') || Number(!!other.bumped) - Number(!!one.bumped) || Date.parse(other.asked) - Date.parse(one.asked));
  const order = [...new Map([...known.filter(({ bumped }) => bumped), ...known.toReversed()].map(({ person }) => [person!.id, person!])).values()];
  const counts = await db<{ id: string; total: number }[]>`select user_id as id, count(*)::int as total from media_requests where user_id = any(${`{${order.map(({ id }) => id).join(',')}}`}::uuid[]) group by 1`;
  const total = new Map(counts.map(({ id, total }) => [id, total]));
  return {
    may, why: may || known.every(({ home }) => home) ? undefined : !answers ? 'You may look at requests, not answer them.' : accounts.length ? 'Your Seerr account can’t manage requests.' : brought.includes(null) ? 'Seerr isn’t answering right now.' : 'Connect your Seerr account to answer requests.',
    people: await Promise.all(order.map(async (person) => ({ person, ...(await habitOf(db, person.id, 14, 7, 0.5)), before: total.get(person.id)! > known.filter((one) => one.person!.id === person.id).length, requests: known.filter((one) => one.person!.id === person.id) }))),
  };
}

/** All there is to ask for of a title: its seasons with their pictures, who asked for which, and the other movies of its collection. */
export async function requestAbout(userId: string, id: string): Promise<RequestAbout> {
  const db = getSql();
  // A season or an episode is asked for with its show.
  const [of] = await db<{ show: string }[]>`select show_id as show from seasons where media_id = ${id} union all select coalesce(e.show_id, s.show_id) from episodes e left join seasons s on s.media_id = e.season_id where e.media_id = ${id} limit 1`;
  const [item] = await mediaViewsForIds(userId, [of?.show ?? id]);
  if (!item) throw new AppError(404, 'This title is unavailable in your library.');
  const mediaId = item.id;
  const [{ homeOwnerId }, seasons, asked, [group], [follow], needs] = await Promise.all([
    requireFeature(userId, 'requests'),
    db<{ id: string; number: number; episodes: number; airs: string | null; first: string | null }[]>`select s.media_id as id, s.season_number as number, count(e.media_id)::int as episodes, (array_agg(e.media_id order by e.episode_number, e.media_id))[1] as first, coalesce(min(m.release_date), own.release_date)::text as airs
      from show_seasons s join media own on own.id = s.media_id and not own.catalogue_excluded left join episodes e on e.season_id = s.media_id left join media m on m.id = e.media_id
      where s.show_id = ${mediaId} and s.season_number > 0 group by s.media_id, s.season_number, own.release_date order by s.season_number`,
    db<{ seasons: number[]; id: string; name: string; avatar: string | null }[]>`select ${rootSeasons(db, db`${mediaId}::uuid`)} as seasons, u.id, coalesce(nullif(u.settings#>>'{profile,displayName}', ''), u.username) as name, u.settings#>>'{profile,avatar}' as avatar
      from media_requests r join users u on u.id = r.user_id where (r.media_id = ${mediaId} or exists(select 1 from show_links l where l.root_id = ${mediaId} and l.part_id = r.media_id and l.state = 'linked' and l.shown <> 'own')) and r.user_id <> ${userId} and r.state in ('pending', 'approved', 'processing') and social_visible(u.id, ${userId}::uuid, 'details')`,
    item.kind !== 'movie' ? [] : db<{ id: string; title: string; members: string[] }[]>`select c.id, c.title, array_agg(r.child_id order by r.position) as members from media_relationships mine join media c on c.id = mine.parent_id and not c.catalogue_excluded
      join media_relationships r on r.parent_id = c.id and r.kind = 'collection' where mine.child_id = ${mediaId} and mine.kind = 'collection' group by c.id, c.title having count(*) between 2 and 20 order by count(*) desc limit 1`,
    db<{ mode: FollowMode }[]>`select mode from request_follows where user_id = ${userId} and media_id = ${mediaId}`,
    item.kind === 'show' ? seasonNeeded(userId, mediaId) : undefined,
  ]);
  const cards = new Map((await asPartOf(mediaId, item.title, await mediaViewsForIds(userId, [...seasons.flatMap(({ id, first }) => (first ? [id, first] : [id])), ...(group ? [group.id, ...group.members] : [])]))).map((card) => [card.id, card]));
  // What a season or an episode has of its own. Everything else on its card is borrowed from the show.
  const wide = (id: string, first: string | null) => { const own = cards.get(id)?.artworkSources?.season; return own?.backdrop ?? own?.thumb ?? (first ? cards.get(first)?.artworkSources?.episode?.thumb : undefined); };
  /** A managed profile doesn't hear who else asked. */
  const by = (number: number): RequestPerson | undefined => { if (homeOwnerId) return; const one = asked.find((row) => row.seasons.includes(number)); return one && { id: one.id, name: one.name, avatar: one.avatar }; };
  return {
    item, seasons: seasons.map(({ id, number, episodes, airs, first }) => ({ number, item: cards.get(id), wide: wide(id, first), episodes, airs: airs ?? undefined, by: by(number) })),
    collection: group && { id: group.id, title: group.title, items: group.members.flatMap((id) => cards.get(id) ?? []), wide: cards.get(group.id)?.backdrop ?? undefined }, follows: follow?.mode, needs, keeps: !homeOwnerId && !item.watchlist,
  };
}

/** The usual size of an hour, by what is in the library already. Only worked out now and then. */
let usual: { at: number; rates: Promise<{ kind: string; sharp: boolean; rate: number }[]> } | undefined;
const rates = () => {
  if (!usual || Date.now() - usual.at > 60 * 60_000) {
    const now = usual = { at: Date.now(), rates: getSql()<{ kind: string; sharp: boolean; rate: number }[]>`select m.kind, coalesce(a.width, 0) >= 3000 as sharp, percentile_cont(0.5) within group (order by a.bitrate)::float8 as rate
      from availability a join media m on m.id = a.media_id where m.kind in ('movie', 'episode') and a.bitrate > 0 and a.state = 'available' group by 1, 2 having count(*) >= 5`.then((all) => [...all]) };
    now.rates.catch(() => { if (usual === now) usual = undefined; });
  }
  return usual.rates;
};
/** About how much room it takes, in bytes: how long it is, at the usual quality of this library. By season, or `all` for a movie. */
export async function sizeOf(mediaId: string, is4k: boolean): Promise<Record<string, number> | undefined> {
  const db = getSql(), [title] = await db<{ kind: string; minutes: number | null }[]>`select kind, runtime_minutes as minutes from media where id = ${mediaId}`;
  const movie = title?.kind === 'movie', rate = (await rates()).find(({ kind, sharp }) => kind === (movie ? 'movie' : 'episode') && sharp === is4k)?.rate;
  if (!title || !rate) return;
  const bytes = (minutes: number) => Math.round(minutes * 60 * rate / 8);
  if (movie) return title.minutes ? { all: bytes(title.minutes) } : undefined;
  const seasons = await db<{ number: number; minutes: number | null; many: number }[]>`select e.season_number as number, avg(coalesce(e.runtime_minutes, m.runtime_minutes))::float8 as minutes, count(*)::int as many
    from show_episodes e join media m on m.id = e.media_id where (e.show_id = ${mediaId} or e.season_id = ${mediaId} and e.home_id = e.show_id) and e.season_number > 0 group by e.season_number`;
  const each = Object.fromEntries(seasons.flatMap(({ number, minutes, many }) => { const long = minutes ?? title.minutes; return long ? [[number, bytes(long * many)]] : []; }));
  return Object.keys(each).length ? each : undefined;
}
