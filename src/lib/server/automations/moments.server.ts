// What happens in Coast that an automation can start from, read back once a minute. Nothing that watches, rates or joins waits for an
// automation: this looks at what the database already keeps, a little further back than one round, and the key of each keeps it from
// starting twice. What a service brings when it is first connected is no news, so none of that starts anything.
import type { SQL } from 'bun';
import type { Step } from '#lib/automations/steps.js';
import type { getSql } from '../db';
import type { About } from './engine.server';

type Sql = ReturnType<typeof getSql>;
/** Something that happened, under a key of its own. */
export type Moment = About & { key: string };
type Part = SQL.Query<unknown>;
type Look = (db: Sql, now: Date, set: Step['set'], own: { id: string; automation: string }) => Promise<Moment[]>;
const minute = 60_000, hour = 60 * minute, day = 24 * hour, most = 50;
/** Long enough that a round that came late misses nothing. */
const back = (now: Date, by = 15 * minute) => new Date(now.getTime() - by);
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
const arrivals = (db: Sql, now: Date, more: Part = db``) => db<{ title: string; whole: string }[]>`select distinct on (coalesce(e.show_id, i.media_id)) i.media_id as title, coalesce(e.show_id, i.media_id) as whole
  from provider_items i join provider_instances s on s.id = i.instance_id join media m on m.id = i.media_id left join episodes e on e.media_id = i.media_id
  where i.arrived_at > ${back(now, hour)} and i.arrived_at > s.created_at + interval '1 day' and not m.catalogue_excluded
    and not exists (select 1 from provider_items o where o.media_id = i.media_id and o.id <> i.id and o.arrived_at < i.arrived_at) ${more}
  order by coalesce(e.show_id, i.media_id), e.season_number, e.episode_number limit ${most}`;

/** How many streams play, the oldest first. One that only changed its quality is still the same. */
const live = (db: Sql, now: Date) => db<{ id: string }[]>`select coalesce(viewing_id, id) as id, min(created_at) as began from playback_sessions
  where state = 'active' and updated_at > ${back(now, 2 * minute)} group by 1 order by began, id limit 500`;
/** When the server was last busy, by automation, so that one stream more or less isn't said again and again. */
const busy = new Map<string, number>();

export const moments: Record<string, Look> = {
  playable: async (db, now, set, { id }) => (await arrivals(db, now, db`and exists (select 1 from availability a where a.provider_item_id = i.id and a.user_id = ${id} and a.state = 'available')
      ${set.mine ? db`and ${follows(db, id, db`i.media_id`, db`e.show_id`)}` : db``}`)).map(({ title, whole }) => ({ title, person: id, key: `${whole}:${dateOf(now)}` })),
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
  // The last episode they had left. Watching one of them again finishes nothing.
  finished: (db, now) => db<Moment[]>`select distinct t.user_id as person, e.show_id as title, t.user_id || ':' || e.show_id || ':' || whole.total_episodes as key
    from tracking_events t join episodes e on e.media_id = t.media_id join tracking_state one on one.user_id = t.user_id and one.media_id = t.media_id and one.play_count <= 1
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
  friend: (you, who) => (you ? 'You asked to be friends' : `${who} wants to be friends`),
  tip: (you, who, what) => `${you ? 'You' : who} recommended ${what}`,
};
