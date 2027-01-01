// What happens in Coast that an automation can start from, read back once a minute. Nothing that watches, rates or joins waits for an
// automation: this looks at what the database already keeps, a little further back than one round, and the key of each keeps it from
// starting twice. What a service brings when it is first connected is no news, so none of that starts anything.
import type { SQL } from 'bun';
import type { Step } from '#lib/automations/steps.js';
import type { getSql } from '../db';
import { titleOf } from './checks.server';
import type { About } from './engine.server';

type Sql = ReturnType<typeof getSql>;
/** Something that happened, under a key of its own. */
export type Moment = About & { key: string };
type Part = SQL.Query<unknown>;
type Look = (db: Sql, now: Date, set: Step['set'], own: { id: string; automation: string }) => Promise<Moment[]>;
const minute = 60_000, hour = 60 * minute, day = 24 * hour, most = 50;
/** Long enough that a round that came late misses nothing. */
const back = (now: Date, by = 15 * minute) => new Date(now.getTime() - by);
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const two = (part: number) => String(part).padStart(2, '0');
const dateOf = (at: Date) => `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
const list = (now: unknown) => (Array.isArray(now) ? (now as string[]) : []);

/** What someone follows: a title they keep for later, or a show they are in or keep. Not what they dropped. */
const follows = (db: Sql, person: string, title: Part, show: Part): Part => db`(exists (select 1 from tracking_state t where t.user_id = ${person} and t.media_id in (${title}, ${show}) and t.watchlist)
    or exists (select 1 from tracking_state t join episodes o on o.media_id = t.media_id where t.user_id = ${person} and t.watched
      and o.show_id in (select ${show} union all select l.root_id from show_links l where l.part_id = ${show} and l.state = 'linked' and l.shown <> 'own'
        and not exists (select 1 from tracking_state gone where gone.user_id = ${person} and gone.media_id = l.root_id and gone.dropped))))
  and not exists (select 1 from tracking_state t where t.user_id = ${person} and t.media_id in (${title}, ${show}) and (t.dropped or t.media_id = ${title} and t.watched))`;
/** What can be played here for the first time. Episodes of one show count once a day, with the first of them. */
const arrivals = (db: Sql, now: Date) => db<{ title: string; whole: string }[]>`select distinct on (coalesce(e.show_id, i.media_id)) i.media_id as title, coalesce(e.show_id, i.media_id) as whole
  from provider_items i join provider_instances s on s.id = i.instance_id join media m on m.id = i.media_id left join episodes e on e.media_id = i.media_id
  where i.arrived_at > ${back(now, hour)} and i.arrived_at > s.created_at + interval '1 day' and not m.catalogue_excluded
    and not exists (select 1 from provider_items o where o.media_id = i.media_id and o.id <> i.id and o.arrived_at < i.arrived_at)
  order by coalesce(e.show_id, i.media_id), e.season_number, e.episode_number limit ${most}`;

/** `first`: the server never had it before. `follows`: they follow it and haven't seen it. */
type Fresh = { title: string; whole: string; season: number | null; number: number | null; at: Date; first: boolean; follows: boolean };
/** What of a show came, in words: a whole season, the first of a new one, or how many. Nothing for a single episode that is neither, which has a name. */
function partOf(came: Fresh[], count: number, seasons: { season: number; total: number; before: number }[]) {
  const of = (season: number) => came.filter((one) => one.season === season);
  const now = [...new Set(came.map(({ season }) => season!))], known = now.map((season) => ({ total: 0, before: 0, ...seasons.find((one) => one.season === season), season }));
  const full = known.every(({ season, total }) => season > 0 && total > 1 && of(season).length >= total);
  if (full) return now.length === 1 ? `All of season ${now[0]}` : `${now.length} seasons`;
  const [only] = known, these = of(only.season);
  if (now.length === 1 && only.season > 0 && !only.before && count === these.length && these.every(({ number }, at) => number === at + 1))
    return count === 1 ? `The first episode of season ${only.season}` : `The first ${count} episodes of season ${only.season}`;
  return count > 1 ? `${count} episodes` : undefined;
}
/** What someone can play now and couldn't before, one for each show. That goes by when it was there for them, not by when its file arrived: a file can lie on the
    server for weeks before Coast finds out what it is. Coast takes in a library page by page, so a show waits until nothing of it came for ten minutes, or an hour at
    the most. Otherwise it would speak of whichever episode happened to be first. */
async function playable(db: Sql, now: Date, mine: boolean, id: string): Promise<Moment[]> {
  // Another file of something they could play until lately is not news.
  const rows = await db<Fresh[]>`select i.media_id as title, coalesce(e.show_id, i.media_id) as whole, e.season_number as season, e.episode_number as number, min(a.since) as at,
      bool_or(coalesce(i.arrived_at > ${back(now, 2 * hour)}, true) and not exists (select 1 from provider_items o where o.media_id = i.media_id and o.id <> i.id and o.arrived_at < a.since - interval '2 hours')) as first,
      ${mine ? follows(db, id, db`i.media_id`, db`e.show_id`) : db`true`} as follows
    from availability a join provider_items i on i.id = a.provider_item_id join provider_instances s on s.id = i.instance_id join provider_connections c on c.id = a.connection_id
      join media m on m.id = i.media_id left join episodes e on e.media_id = i.media_id
    where a.user_id = ${id} and a.state = 'available' and a.since > ${back(now, 2 * hour)} and a.since > greatest(s.created_at, c.created_at) + interval '1 day' and i.kind in ('movie', 'episode') and not m.catalogue_excluded
      and not exists (select 1 from availability o where o.user_id = a.user_id and o.media_id = a.media_id and o.id <> a.id
        and (o.state = 'available' and (o.since is null or o.since < a.since) or o.state <> 'available' and o.since > a.since - interval '1 day'))
    group by i.media_id, e.media_id, e.show_id, e.season_number, e.episode_number order by 2, 3, 4 limit 5000`;
  const found: Moment[] = [], shows: { whole: string; came: Fresh[]; next: Fresh[]; key: string }[] = [];
  const all = [...Map.groupBy(rows, (one) => one.whole)].map(([whole, came]) => ({ whole, came, next: came.filter((one) => one.follows) })).filter(({ next }) => next.length);
  // A few that are back are news. Many at once are a drive or a library that was away.
  const few = all.filter(({ next }) => !next.some(({ first }) => first)).length <= 3;
  for (const { whole, came, next } of all) {
    const first = next.some((one) => one.first), times = came.map(({ at }) => at.getTime()), last = Math.max(...times), key = `${whole}:${dateOf(new Date(last))}`, film = next[0].season === null;
    if (!first && !few) continue;
    if (!(film && first) && last > now.getTime() - 10 * minute && Math.min(...times) > now.getTime() - hour) continue;
    if (film) found.push({ title: whole, person: id, key }); else shows.push({ whole, came, next, key });
  }
  if (shows.length) {
    // `before`: what of the season was there for them already.
    const seasons = await db<{ show: string; season: number; total: number; before: number }[]>`select e.show_id as show, e.season_number as season, count(*)::int as total,
        count(*) filter (where e.media_id <> all(${db.array(shows.flatMap(({ came }) => came.map(({ title }) => title)), 'uuid')}) and exists (select 1 from availability a where a.media_id = e.media_id and a.user_id = ${id} and a.state = 'available'))::int as before
      from episodes e join media m on m.id = e.media_id where e.show_id = any(${db.array(shows.map(({ whole }) => whole), 'uuid')}) and not m.catalogue_excluded group by 1, 2`;
    for (const { whole, came, next, key } of shows) {
      const words = partOf(came, next.length, seasons.filter(({ show }) => show === whole));
      found.push({ title: next[0].title, person: id, key, ...(words ? { part: { show: whole, words } } : {}) });
    }
  }
  return found.slice(0, most);
}

/** How many streams play, the oldest first. One that only changed its quality is still the same. */
const live = (db: Sql, now: Date) => db<{ id: string }[]>`select coalesce(viewing_id, id) as id, min(created_at) as began from playback_sessions
  where state = 'active' and updated_at > ${back(now, 2 * minute)} group by 1 order by began, id limit 500`;
/** How something stood in the last round, by automation, for what keeps no time of its own. The first look only remembers, so a restart starts nothing. */
const stood = new Map<string, Map<string, string>>();
function changes(of: string, now: Map<string, string>) {
  const before = stood.get(of);
  stood.set(of, now);
  const only = (one: Map<string, string>, other: Map<string, string>) => [...one].filter(([key]) => !other.has(key));
  return before ? { came: only(now, before), gone: only(before, now) } : { came: [], gone: [] };
}
/** What is on a list now. Up next and Later are the owner's, a list with a name of its own is whoever's made it. */
const onList = (db: Sql, which: string, person: string) => (which === 'up-next' ? db<{ title: string }[]>`select media_id as title from up_next where user_id = ${person}`
  : which === 'later' ? db<{ title: string }[]>`select media_id as title from tracking_state where user_id = ${person} and watchlist`
  : uuid.test(which) ? db<{ title: string }[]>`select distinct media_id as title from list_items where list_id = ${which}` : Promise.resolve([]));
/** Many at once are an import, and that is no news. */
const turned = (which: 'came' | 'gone'): Look => async (db, now, set, { id, automation }) => {
  if (set.which === 'watched') return (await db<{ title: string; at: Date }[]>`select media_id as title, max(created_at) as at from tracking_events where user_id = ${id} and action = ${which === 'came' ? 'watch' : 'unwatch'} and applied and merged_into is null
    and created_at > ${back(now)} and occurred_at > created_at - interval '1 day' group by media_id limit ${most}`).map(({ title, at }) => ({ title, person: id, key: `${title}:${at.toISOString()}` }));
  const found = changes(`${automation}:${set.which}`, new Map((await onList(db, `${set.which}`, id)).map(({ title }) => [title, ''])))[which];
  return found.length > most ? [] : found.map(([title]) => ({ title, person: id, key: `${title}:${Math.floor(now.getTime() / minute)}` }));
};
/** When the server was last busy, by automation, so that one stream more or less isn't said again and again. */
const busy = new Map<string, number>();

export const moments: Record<string, Look> = {
  playable: (db, now, set, { id }) => playable(db, now, !!set.mine, id),
  arrived: async (db, now) => (await arrivals(db, now)).map(({ whole }) => ({ title: whole, key: `${whole}:${dateOf(now)}` })),
  // Coast knows the day an episode comes out, not the hour, so it is said in the morning.
  airs: async (db, now, set, { id }) => (now.getHours() < 9 ? [] : (await db<{ title: string }[]>`select distinct on (e.show_id) e.media_id as title from episodes e join media m on m.id = e.media_id
    where m.release_date = ${dateOf(now)}::date and not e.is_special and e.season_number > 0 and not m.catalogue_excluded ${set.mine ? db`and ${follows(db, id, db`e.media_id`, db`e.show_id`)}` : db``}
    order by e.show_id, e.season_number, e.episode_number limit ${most}`).map(({ title }) => ({ title, person: id, key: title }))),
  // A whole season that is marked at once is one thing that happened. What an import brings from years ago is none.
  watched: (db, now) => db<Moment[]>`select distinct on (key) * from (select t.user_id as person, t.media_id as title, t.created_at as at,
      t.user_id || ':' || coalesce(e.show_id, t.media_id) || ':' || floor(extract(epoch from t.created_at) / 600)::bigint as key
    from tracking_events t left join episodes e on e.media_id = t.media_id where t.action = 'watch' and t.applied and t.merged_into is null and t.created_at > ${back(now)}
      and t.occurred_at_known and t.occurred_at > t.created_at - interval '1 day') found order by key, at desc limit ${most}`,
  // The last episode they had left. Watching one of them again finishes nothing, and neither does one in their own mix.
  finished: (db, now) => db<Moment[]>`select distinct t.user_id as person, e.show_id as title, t.user_id || ':' || e.show_id || ':' || whole.total_episodes as key
    from tracking_events t join episodes e on e.media_id = t.media_id join tracking_state one on one.user_id = t.user_id and one.media_id = t.media_id and one.play_count <= 1 and t.source <> 'mix'
      join tracking_state whole on whole.user_id = t.user_id and whole.media_id = e.show_id and whole.total_episodes > 0 and whole.completed_episodes >= whole.total_episodes
    where t.action = 'watch' and t.applied and t.merged_into is null and t.created_at > ${back(now)} and t.occurred_at_known and t.occurred_at > t.created_at - interval '1 day' limit ${most}`,
  dropped: (db, now) => db<Moment[]>`select user_id as person, media_id as title, id::text as key from tracking_events
    where action = 'drop' and applied and merged_into is null and created_at > ${back(now)} and occurred_at_known and occurred_at > created_at - interval '1 day' order by created_at limit ${most}`,
  // Ratings from elsewhere come without when they were given, so only those given in Coast count.
  rated: (db, now, set) => db<Moment[]>`select user_id as person, media_id as title, user_id || ':' || media_id || ':' || extract(epoch from updated_at) as key from ratings
    where updated_at > ${back(now)} and source = 'coast' and value >= ${+set.least} order by updated_at limit ${most}`,

  busy: async (db, now, set, { automation }) => {
    const all = await live(db, now), from = +set.streams, before = busy.get(automation);
    if (all.length < from) return [];
    busy.set(automation, now.getTime());
    // The stream that made it busy names it, so that it isn't said again after a restart.
    return before && now.getTime() - before < 10 * minute ? [] : [{ what: 'The server is busy', key: all[from - 1].id }];
  },
  // Since when it is quiet is read from what was played, so a restart doesn't start it over.
  calm: async (db, now, set) => {
    if ((await live(db, now)).length > +set.streams) return [];
    const [last] = await db<{ at: Date | null }[]>`with all_of_it as materialized (select coalesce(viewing_id, id) as id, min(created_at) as began, max(updated_at) as ended from playback_sessions where updated_at > ${back(now, 2 * day)} and played_seconds > 0 group by 1)
      select max(one.ended) as at from all_of_it one where (select count(*) from all_of_it o where o.began <= one.ended and o.ended >= one.ended) > ${+set.streams}`;
    if (!last?.at || now.getTime() - last.at.getTime() < +set.for * minute || now.getTime() - last.at.getTime() > day) return [];
    return [{ what: 'The server is quiet', key: last.at.toISOString() }];
  },

  answered: async (db, now, set) => (await db<{ request: string; person: string; title: string; name: string; no: boolean }[]>`select r.id as request, r.user_id as person, r.media_id as title, m.title as name, r.state = 'declined' as no
    from media_requests r join media m on m.id = r.media_id where coalesce(r.answered_at, case when r.state = 'declined' then r.updated_at end) > ${back(now)} and r.state in ('approved', 'processing', 'available', 'declined')
    and not r.joined order by r.updated_at limit ${most}`).filter(({ no }) => !list(set.how).length || list(set.how).includes(no ? 'declined' : 'approved'))
    .map(({ no, name, ...one }) => ({ ...one, what: `${name} was ${no ? 'declined' : 'approved'}`, key: `${one.request}:${no}` })),
  ready: (db, now) => db<Moment[]>`select r.id as request, r.user_id as person, r.media_id as title, r.id::text as key from media_requests r
    where r.state = 'available' and r.ready_at > ${back(now)} and exists (select 1 from provider_connections c where c.user_id = r.user_id and c.instance_id = r.instance_id and c.created_at < r.ready_at - interval '1 hour')
    order by r.ready_at limit ${most}`,
  // What isn't out yet isn't stuck.
  stuck: (db, now, set, { automation }) => db<Moment[]>`select r.id as request, r.user_id as person, r.media_id as title, r.id::text as key from media_requests r join media m on m.id = r.media_id
    where r.state in ('approved', 'processing') and greatest(coalesce(r.answered_at, r.created_at), m.release_date::timestamptz) <= ${new Date(now.getTime() - +set.days * day)}
    and not exists (select 1 from automation_runs a where a.key = ${`${automation}:stuck:`} || r.id) order by r.created_at limit ${most}`,

  joined: (db, now) => db<Moment[]>`select id as person, id::text as key from users where created_at > ${back(now)} and password_hash is not null and not disabled order by created_at limit ${most}`,
  // The first one is how they joined.
  device: (db, now) => db<Moment[]>`select d.user_id as person, d.id::text as key from user_devices d where d.created_at > ${back(now)}
    and exists (select 1 from user_devices o where o.user_id = d.user_id and o.created_at < d.created_at - interval '1 minute') order by d.created_at limit ${most}`,
  'signed-out': async (db, now, set) => (await db<{ id: string; name: string; provider: string }[]>`select distinct c.id, i.name, i.provider from outbox_actions o join provider_connections c on c.id = o.connection_id join provider_instances i on i.id = c.instance_id
    where o.state = 'failed' and o.created_at > ${back(now, day)} and o.updated_at > ${back(now)} and o.payload#>>'{_jobFailure,remedy}' = 'connection' limit ${most}`)
    .filter(({ provider }) => !list(set.what).length || list(set.what).includes(provider)).map(({ id, name }) => ({ what: `${name} needs signing in`, key: `${id}:${dateOf(now)}` })),
  friend: (db, now, _, { id }) => db<Moment[]>`select requested_by as person, id::text as key from friendships
    where state = 'pending' and ${id}::uuid in (user_a, user_b) and requested_by <> ${id} and updated_at > ${back(now)} order by updated_at limit ${most}`,
  listed: turned('came'),
  unlisted: turned('gone'),
  // By when it was won, so that connecting Steam doesn't bring years of them.
  won: async (db, now) => (await db<{ person: string; title: string; name: string; game: string; who: string; key: string }[]>`select a.user_id as person, coalesce(nullif(u.settings#>>'{profile,displayName}', ''), u.username) as who, g.game_id as title, g.name, ${titleOf(db, db`g.game_id`)} as game, a.user_id || ':' || g.id as key
    from game_achievement_progress p join sync_accounts a on a.id = p.account_id join users u on u.id = a.user_id join game_achievements g on g.id = p.achievement_id
    where p.unlocked and p.unlocked_at > ${back(now, day)} and p.updated_at > ${back(now)} order by p.unlocked_at desc limit ${most}`).map(({ name, game, who, ...one }) => ({ ...one, what: `${who} won “${name}” in ${game}` })),
  'new-season': async (db, now) => (await db<{ person: string; title: string; name: string; season: number }[]>`select distinct f.user_id as person, f.media_id as title, ${titleOf(db, db`f.media_id`)} as name, s.season_number as season from request_follows f join seasons s on s.show_id = f.media_id
      join media m on m.id = s.media_id join media w on w.id = f.media_id where s.season_number > 0 and m.created_at > ${back(now)} and w.created_at < m.created_at - interval '1 hour' limit ${most}`)
    .map(({ name, season, ...one }) => ({ ...one, what: `${name} gets season ${season}`, key: `${one.person}:${one.title}:${season}` })),
  converted: (db, now) => db<Moment[]>`select distinct on (key) user_id as person, media_id as title, coalesce(viewing_id, id)::text as key from playback_sessions
    where delivery = 'transcode' and share_id is null and created_at > ${back(now)} order by key, created_at desc limit ${most}`,
  nearly: (db, now, _, { id }) => db<Moment[]>`select data->>'actorId' as person, w.id as title, source_key as key from notifications n join works w on w.id::text = n.data->>'subjectId'
    where n.user_id = ${id} and n.kind = 'friend-near' and n.created_at > ${back(now)} order by n.created_at limit ${most}`,
  // One that waits without a title begins once there is something to play, however long that was.
  party: async (db, now, _, { automation }) => {
    const waits = await db<{ id: string }[]>`select id from synced_rooms where media_id is null and ended_at is null and created_at > ${back(now, day)}`, { gone } = changes(`${automation}:party`, new Map(waits.map(({ id }) => [id, ''])));
    return (await db<{ id: string; person: string; title: string; ended: boolean; name: string; who: string }[]>`select r.id, host_id as person, media_id as title, ended_at is not null as ended, ${titleOf(db, db`r.media_id`)} as name, coalesce(nullif(u.settings#>>'{profile,displayName}', ''), u.username) as who
      from synced_rooms r join users u on u.id = r.host_id where media_id is not null and (r.created_at > ${back(now, hour)} or ended_at > ${back(now)} or r.id = any(${db.array(gone.map(([id]) => id), 'uuid')})) order by r.created_at limit ${most}`)
      .map(({ id, ended, name, who, ...one }) => ({ ...one, stopped: ended, what: ended ? `${who}’s party with ${name} ended` : `${who} started a party with ${name}`, key: `${id}:${ended}` }));
  },
  // What the owner was told about parties: their own, and those they are asked to.
  planned: async (db, now, set, { id }) => (await db<{ person: string; title: string | null; what: string; source: string; at: Date }[]>`select coalesce(n.data->>'actorId', n.user_id::text) as person, w.id as title, n.title as what, n.source_key as source, n.created_at as at
      from notifications n left join works w on w.id::text = n.data->>'workId' where n.user_id = ${id} and n.kind = 'planning' and n.created_at > ${back(now)} and n.source_key like 'plan:%:%' order by n.created_at limit ${most}`).flatMap(({ source, title, at, ...one }) => {
    const parts = source.split(':').slice(2), is = parts[0] === 'soon' ? 'it-is-about-to-start' : parts[0] === 'off' ? 'it-is-called-off' : parts[0] === 'at' || parts[0] === 'change' ? 'it-moves' : 'someone-answers';
    return list(set.what).length && !list(set.what).includes(is) ? [] : [{ ...one, title: title ?? undefined, key: `${source}:${at.toISOString()}` }];
  }),
  opened: (db, now) => db<Moment[]>`select work_id as title, id::text as key from playback_shares where claimed_at > ${back(now)} order by claimed_at limit ${most}`,
  lapsed: (db, now) => db<Moment[]>`select subject_id as person, a.id::text as key from account_audit a join users u on u.id = a.subject_id where event = 'account.exception-ended' and a.created_at > ${back(now)} order by a.created_at limit ${most}`,
  // What an admin was told two weeks ago is forgotten, which doesn't mean that it works. Nor does it when it only failed once more.
  works: async (_db, now, _, { automation }) => {
    const { openTrouble, troubleWords } = await import('../emails/kinds.server'), all = Array.from(await openTrouble()), open = new Set(all.map(({ key }) => key));
    const recent = all.filter(({ at }) => Date.parse(at) > now.getTime() - 13 * day);
    const { gone } = changes(`${automation}:works`, new Map(recent.map(({ key, title, body, at }) => [key, JSON.stringify([troubleWords(title, body).title, at])])));
    return gone.filter(([key]) => !open.has(key)).map(([key, last]) => {
      const [title, at] = JSON.parse(last) as [string, string];
      return { what: title.endsWith(' needs you') ? `${title.slice(0, -' needs you'.length)} works again` : `Solved: ${title}`, key: `${key}:${at}` };
    });
  },
  disagrees: async (db, now, _, { automation }) => {
    const { came } = changes(`${automation}:disagrees`, new Map((await db<{ id: string }[]>`select v.id from sync_values v join provider_connections c on c.id = v.connection_id join provider_instances i on i.id = c.instance_id where v.conflict and i.provider = 'trakt'`).map(({ id }) => [id, ''])));
    return came.length ? [{ what: `Coast and Trakt disagree about ${came.length === 1 ? 'something' : `${came.length} things`}`, key: `${came[0][0]}:${Math.floor(now.getTime() / minute)}` }] : [];
  },
  tip: (db, now, _, { id }) => db<Moment[]>`select sender_id as person, work_id as title, id::text as key from social_recommendations where recipient_id = ${id} and created_at > ${back(now)} order by created_at limit ${most}`,
};

/** What happened, for a note that says nothing of its own. */
export const happened: Record<string, (you: boolean, who: string, what: string) => string> = {
  playable: (_, __, what) => `${what} can be played`,
  arrived: (_, __, what) => `${what} is new`,
  airs: (_, __, what) => `${what} is out today`,
  watched: (you, who, what) => `${you ? 'You' : who} watched ${what}`,
  finished: (you, who, what) => `${you ? 'You' : who} finished ${what}`,
  dropped: (you, who, what) => `${you ? 'You' : who} dropped ${what}`,
  rated: (you, who, what) => `${you ? 'You' : who} rated ${what}`,
  quiet: (you, who, what) => `${you ? 'You haven’t' : `${who} hasn’t`} watched ${what}`,
  stuck: (_, __, what) => `${what} is still not here`,
  joined: (you, who) => (you ? 'Welcome to Coast' : `${who} is new here`),
  device: (you, who) => `${you ? 'You' : who} signed in on a new device`,
  listed: (_, __, what) => `${what} is on your list`,
  unlisted: (_, __, what) => `${what} left your list`,
  converted: (you, who, what) => `${you ? 'Your' : `${who}’s`} stream of ${what} is converted`,
  nearly: (you, who, what) => `${you ? 'You are' : `${who} is`} nearly as far in ${what}`,
  opened: (_, __, what) => `A shared link to ${what} was opened`,
  lapsed: (you, who) => `${you ? 'Your' : `${who}’s`} extra access ran out`,
  friend: (you, who) => (you ? 'You asked to be friends' : `${who} wants to be friends`),
  tip: (you, who, what) => `${you ? 'You' : who} recommended ${what}`,
};
