import { sql, type SQL } from 'drizzle-orm';
import { workCards } from '#lib/collection/query.server.js';
import { DomainError } from '#lib/core/errors.js';
import { recordedWatches } from '#lib/core/tracking/recorded-watches.server.js';
import { musicAlbumMembers } from '#lib/music/editions.server.js';
import { seriesOf } from '#lib/reading/pages.server.js';
import { readingWork } from '#lib/reading/query.server.js';
import { getDb } from '#lib/server/db/index.js';
import { withReadCancellation } from '#lib/server/db/read-cancellation.js';
import { requireEnabledCategory } from '#lib/server/experimental.js';
import { getFeatureConfig } from '#lib/server/features.js';
import type { Someone, Stats, Time } from './model';

/** by hand: how many friends and how many times there is room for, how many records come after one, within how many hours of it, and after how many minutes nobody was still reading one issue */
const FRIENDS = 12, TIMES = 12, AFTER = 5, SOON = 3, SITTING = 180;
type Row = Record<string, unknown>;
const rows = async <One extends Row>(query: SQL) => Array.from(await getDb().execute<One>(query), (row) => row as One);
const list = (ids: string[]) => sql`${`{${ids.join(',')}}`}::uuid[]`;
const day = (at: unknown) => (at ? new Date(at as string).toISOString() : undefined);
const yearly = (all: { year: number; times: number }[]) => all.map(({ year, times }) => ({ year, times }));

type Friend = Someone & { activity: boolean; progress: boolean; ratings: boolean };
/** Friends who share anything of this sort, with what they share of it. Whoever keeps it to themselves is not named. */
async function friendsOf(userId: string, category: string): Promise<Friend[]> {
  const shared = (section: string) => sql`social_visible(u.id,${userId}::uuid,${section},${category})`;
  return (await rows<{ id: string; name: string; art: string | null; activity: boolean; progress: boolean; ratings: boolean }>(sql`with friend as (
      select case when user_a=${userId}::uuid then user_b else user_a end as id from friendships where state='accepted' and ${userId}::uuid in (user_a,user_b))
    select * from (select u.id,u.username as name,case when social_visible(u.id,${userId}::uuid,'details') then u.settings->'profile'->>'avatar' end as art,
      ${shared('activity')} as activity,${shared('progress')} as progress,${shared('ratings')} as ratings
    from users u join friend on friend.id=u.id where coast_feature_enabled(u.id,'social')) one where activity or progress order by name,id`)).map((one) => ({ ...one, art: one.art ?? undefined }));
}
const who = (friends: Friend[], what: 'activity' | 'progress') => list(friends.filter((one) => one[what]).map(({ id }) => id));
/** The stars everyone here gave it, by who. A friend who keeps theirs back has none. */
async function starsOf(userId: string, id: string, friends: Friend[]) {
  return new Map((await rows<{ who: string; value: number }>(sql`select user_id as who,value from ratings where media_id=${id} and user_id=any(${list([userId, ...friends.filter((one) => one.ratings).map(({ id }) => id)])})`)).map(({ who, value }) => [who, value]));
}
/** Those of a friend that began last, before the oldest go. In the order they began. */
const latest = (times: Time[]) => { const at = (one: Time) => one.from ?? one.to ?? ''; return times.toSorted((one, other) => at(one).localeCompare(at(other))).slice(-TIMES); };

type Told = Omit<Stats, 'kind' | 'people'>;
async function movie(userId: string, id: string, friends: Friend[]): Promise<Told> {
  const [seen, theirs, stars] = await Promise.all([
    rows<{ at: Date | string }>(sql`select occurred_at as at from (${recordedWatches(userId, id)}) w where media_id=${id} and occurred_at_known order by occurred_at`),
    rows<{ who: string; at: Date | string }>(sql`select user_id as who,max(occurred_at) as at from tracking_events where media_id=${id} and action='watch' and applied and merged_into is null and occurred_at_known and user_id=any(${who(friends, 'activity')}) group by 1`),
    starsOf(userId, id, friends),
  ]);
  const years = new Map<number, number>();
  for (const { at } of seen) { const year = new Date(at).getUTCFullYear(); years.set(year, (years.get(year) ?? 0) + 1); }
  return {
    years: [...years].map(([year, times]) => ({ year, times })),
    // The stars someone gave it are what they think now, so they stand with the last time.
    times: latest([...seen.map(({ at }, i) => ({ to: day(at), stars: i === seen.length - 1 ? stars.get(userId) : undefined })), ...theirs.map(({ who, at }) => ({ who, to: day(at), stars: stars.get(who) }))]),
  };
}

async function show(userId: string, id: string, friends: Friend[]): Promise<Told> {
  // What a watch without a known length lasted is as long as the show says an episode is.
  const watched = sql`select e.media_id,greatest(t.play_count,1)*coalesce(nullif(e.runtime_minutes,0),nullif(m.runtime_minutes,0),nullif(s.runtime_minutes,0),0) as minutes from tracking_state t join episodes e on e.media_id=t.media_id join media m on m.id=e.media_id join media s on s.id=e.show_id where t.user_id=${userId} and (t.watched or t.play_count>0)`;
  const [years, rounds, theirs, rated, stars, [share], [size], on] = await Promise.all([
    rows<{ year: number; times: number }>(sql`select extract(year from occurred_at at time zone 'UTC')::int as year,count(*)::int as times from (${recordedWatches(userId, id)}) w where occurred_at_known and kind='episode' group by 1 order by 1`),
    // The first time of each episode is the first time through, the second of each the second.
    rows<{ from: Date | string; to: Date | string; many: number }>(sql`select min(occurred_at) filter(where occurred_at_known) as "from",max(occurred_at) filter(where occurred_at_known) as "to",count(*)::int as many from (
      select w.*,row_number() over(partition by media_id order by occurred_at) as round from (${recordedWatches(userId, id)}) w join episodes e using(media_id) where not e.is_special) one group by round order by round limit ${TIMES}`),
    rows<{ who: string; from: Date | string; to: Date | string; many: number }>(sql`select t.user_id as who,min(t.occurred_at) as "from",max(t.occurred_at) as "to",count(distinct t.media_id)::int as many from tracking_events t join show_episodes e on e.media_id=t.media_id
      where e.show_id=${id} and not e.is_special and t.action='watch' and t.applied and t.merged_into is null and t.occurred_at_known and t.user_id=any(${who(friends, 'activity')}) group by 1`),
    rows<{ id: string; value: number }>(sql`select r.media_id as id,r.value from ratings r join show_episodes e on e.media_id=r.media_id where r.user_id=${userId} and e.show_id=${id}`),
    starsOf(userId, id, friends),
    rows<{ mine: number; all: number }>(sql`select coalesce(sum(minutes) filter(where media_id in (select part.media_id from show_episodes part where part.show_id=${id})),0)::int as mine,coalesce(sum(minutes),0)::int as "all" from (${watched}) one`),
    rows<{ many: number; ended: boolean }>(sql`select count(*) filter(where m.release_date is null or m.release_date<=now())::int as many,coalesce((select lower(status) in ('ended','canceled','cancelled') from shows where media_id=${id}),false) as ended from show_episodes e join media m on m.id=e.media_id where e.show_id=${id} and not e.is_special`),
    rows<{ who: string; in: string }>(sql`select distinct on(t.user_id) t.user_id as who,e.media_id as "in" from tracking_state t join show_episodes e on e.media_id=t.media_id
      where e.show_id=${id} and not e.is_special and t.watched and t.user_id=any(${who(friends, 'activity')}) order by t.user_id,e.season_number desc,e.episode_number desc`),
  ]);
  const all = size?.many ?? 0, done = (many: number) => many >= all, dated = rounds.filter(({ from, many }, i) => from && (!i || many > all / 2)); // by hand: one that was only looked at again is no second time through
  return {
    years: yearly(years), stars: Object.fromEntries(rated.map(({ id, value }) => [id, value])), share, on: on.map((one) => ({ ...one, far: 1 })),
    times: latest([...dated.map(({ from, to, many }, i) => ({ from: day(from), ...(done(many) ? { to: day(to) } : { open: true }), stars: i === dated.length - 1 ? stars.get(userId) : undefined })),
      ...theirs.map(({ who, from, to, many }) => ({ who, from: day(from), ...(done(many) ? { to: day(to) } : { open: true }), stars: stars.get(who) }))]),
  };
}

async function album(userId: string, id: string, friends: Friend[]): Promise<Told> {
  const songs = list([...new Set((await musicAlbumMembers(id)).map((one) => one.id))]);
  const [years, most, [share], after] = await Promise.all([
    rows<{ year: number; times: number }>(sql`select extract(year from occurred_at at time zone 'UTC')::int as year,count(*)::int as times from music_listens where user_id=${userId} and track_id=any(${songs}) and occurred_at_known group by 1 order by 1`),
    rows<{ who: string; much: number }>(sql`select user_id as who,sum(play_count)::int as much from music_progress where track_id=any(${songs}) and user_id=any(${list([userId, ...friends.filter((one) => one.activity).map(({ id }) => id)])}) group by 1 having sum(play_count)>0 order by 2 desc,1`),
    // Beside everything by whoever made it, on whichever record that is.
    rows<{ mine: number; all: number }>(sql`select coalesce(sum(p.play_count) filter(where p.track_id=any(${songs})),0)::int as mine,coalesce(sum(p.play_count),0)::int as "all" from music_progress p
      where p.user_id=${userId} and (p.track_id=any(${songs}) or exists(select 1 from music_credits c join music_credits own on own.artist_id=c.artist_id and own.work_id=${id} and own.role='album-artist' where c.work_id=p.track_id and c.role in ('artist','album-artist')))`),
    rows<{ id: string; times: number }>(sql`select next.id,count(*)::int as times from (
        select track_id,lead(track_id) over(order by occurred_at,id) as then,lead(occurred_at) over(order by occurred_at,id)-occurred_at as gap from music_listens where user_id=${userId} and occurred_at_known
      ) one join lateral (select w.id from media_relationships r join music_works w on w.id=r.parent_id and w.kind='album' where r.child_id=one.then and r.kind='contains' order by r.position,r.parent_id limit 1) next on true
      where one.track_id=any(${songs}) and one.then<>all(${songs}) and one.gap<make_interval(hours=>${SOON}::int) group by next.id order by 2 desc,1 limit ${AFTER}`),
  ]);
  const cards = after.length ? await workCards(userId, userId, after.map((one) => one.id)) : [];
  return {
    years: yearly(years), times: [], share, most: most.map(({ who, much }) => ({ who: who === userId ? undefined : who, much })),
    after: after.flatMap(({ id, times }) => { const card = cards.find((one) => ('workId' in one && one.workId || one.id) === id); return card ? [{ id, name: card.title, art: card.poster ?? undefined, times }] : []; }),
  };
}

type Was = { who: string; state: string; at: Date | string };
/** From what was said about it over time: it begins when someone starts to read and ends when they are through. */
function timesIn(told: Was[]): Time[] {
  const times: Time[] = [];
  let from: string | undefined;
  for (const { state, at } of told) {
    if (state === 'reading') from ??= day(at);
    else if (state === 'completed') { times.push({ from, to: day(at) }); from = undefined; }
  }
  return times;
}
async function reading(userId: string, id: string, friends: Friend[]): Promise<Told> {
  const item = await readingWork(userId, id), series = await seriesOf(id, item), run = list(series?.issues.map((one) => one.id) ?? [id]);
  // When someone was in it is what they did, and how far they are is how far they are: whoever shares only one of the two shares only that.
  const [now, past, dated, stars, on, [share], spent, years] = await Promise.all([
    rows<{ state: string; from: Date | string | null; to: Date | string | null }>(sql`select state,started_at as "from",completed_at as "to" from reading_progress where user_id=${userId} and work_id=${id}`),
    rows<Was>(sql`select user_id as who,state,occurred_at as at from reading_history where user_id=${userId} and work_id=${id} order by occurred_at,id`),
    rows<{ who: string; state: string; from: Date | string | null; to: Date | string | null }>(sql`select user_id as who,state,started_at as "from",completed_at as "to" from reading_progress where work_id=${id} and user_id=any(${list(friends.filter((one) => one.activity && one.progress).map(({ id }) => id))}) and state in ('reading','completed')`),
    starsOf(userId, id, friends),
    rows<{ who: string; in: string; far: number }>(sql`select p.user_id as who,p.work_id as "in",case when p.state='completed' then 1 else coalesce(least(p.page::real/nullif(coalesce(p.total_pages,r.page_count),0),1),0) end::real as far from reading_progress p join reading_works r on r.id=p.work_id
      where p.work_id=any(${run}) and p.user_id=any(${who(friends, 'progress')}) and (p.state='completed' or p.page>0)`),
    // What was finished counts whole, also where nobody said its last page.
    rows<{ mine: number; all: number }>(sql`select coalesce(sum(pages) filter(where work_id=any(${run})),0)::int as mine,coalesce(sum(pages),0)::int as "all" from (select p.work_id,case when p.state='completed' then coalesce(p.total_pages,r.page_count,p.page) else p.page end as pages
      from reading_progress p join reading_works r on r.id=p.work_id where p.user_id=${userId} and r.kind=${item.kind}) one`),
    // Coast's own reader knows when someone opened it and turned the last page there. Without that there is when it was begun and done, if that was in one go.
    item.kind === 'comic' ? rows<{ id: string; minutes: number }>(sql`with sat as (select work_id,sum(least(extract(epoch from coalesce(position_updated_at,closed_at)-created_at)/60,${SITTING})) as minutes from reading_sessions where user_id=${userId} and work_id=any(${run}) and share_id is null and coalesce(position_updated_at,closed_at)>created_at group by 1)
      select p.work_id as id,round(coalesce(sat.minutes,extract(epoch from p.completed_at-p.started_at)/60))::int as minutes from reading_progress p left join sat on sat.work_id=p.work_id
      where p.user_id=${userId} and p.work_id=any(${run}) and (sat.minutes>=1 or p.completed_at-p.started_at between interval '1 minute' and make_interval(mins=>${SITTING}::int))`) : [],
    rows<{ year: number; times: number }>(sql`select extract(year from at at time zone 'UTC')::int as year,count(*)::int as times from (select distinct work_id,date_trunc('minute',at) as at from (
        select work_id,occurred_at as at from reading_history where user_id=${userId} and work_id=any(${run}) and state='completed' union all select work_id,completed_at from reading_progress where user_id=${userId} and work_id=any(${run}) and state='completed') had) one group by 1 order by 1`),
  ]);
  const own = timesIn(past), [last] = now;
  if (last?.state === 'reading' && last.from) own.push({ from: day(last.from), open: true });
  else if (last?.state === 'completed') {
    // What was noted all at once has only its end over time, and what it is now knows when it began too.
    const had = own.find(({ to }) => to === day(last.to));
    if (!had) own.push({ from: day(last.from), to: day(last.to) }); else had.from ??= day(last.from);
  }
  if (own.length) own[own.length - 1]!.stars = stars.get(userId);
  return {
    years: yearly(years), share, on, spent: spent.length ? Object.fromEntries(spent.map(({ id, minutes }) => [id, minutes])) : undefined,
    times: latest([...own, ...dated.filter(({ from, to }) => from || to).map(({ who, state, from, to }) => ({ who, from: day(from), ...(state === 'completed' ? { to: day(to) } : { open: true }), stars: stars.get(who) }))]),
  };
}

async function game(userId: string, id: string, friends: Friend[]): Promise<Told> {
  const everyone = list([userId, ...friends.filter((one) => one.activity).map(({ id }) => id)]);
  // What a server counted has the longer total, as on the page of the game itself.
  const minutes = (people: SQL, only: SQL) => sql`select who,game,greatest(coalesce(sum(played),0),coalesce(sum(counted),0))::int as minutes from (
      select p.user_id as who,coast_game_root(p.game_id) as game,s.minutes_played as played,null::int as counted from game_playthroughs p join game_sessions s on s.playthrough_id=p.id where p.user_id=any(${people}) and ${only}
      union all select c.user_id,coast_game_root(p.game_id),null,p.minutes_played from game_account_state p join provider_connections c on c.sync_account_id=p.account_id join provider_instances i on i.id=c.instance_id where c.user_id=any(${people}) and c.status='connected' and i.enabled and ${only}) one group by 1,2`;
  const [most, [all], years] = await Promise.all([
    rows<{ who: string; much: number }>(sql`select who,minutes as much from (${minutes(everyone, sql`coast_game_root(p.game_id)=coast_game_root(${id}::uuid)`)}) one where minutes>0 order by 2 desc,1`),
    rows<{ all: number }>(sql`select coalesce(sum(minutes),0)::int as "all" from (${minutes(list([userId]), sql`true`)}) one`),
    rows<{ year: number; times: number }>(sql`select extract(year from s.played_at at time zone 'UTC')::int as year,count(distinct (s.played_at at time zone 'UTC')::date)::int as times from game_playthroughs p join game_sessions s on s.playthrough_id=p.id where p.user_id=${userId} and coast_game_root(p.game_id)=coast_game_root(${id}::uuid) group by 1 order by 1`),
  ]);
  return { years: yearly(years), times: [], share: { mine: most.find(({ who }) => who === userId)?.much ?? 0, all: all?.all ?? 0 }, most: most.map(({ who, much }) => ({ who: who === userId ? undefined : who, much })) };
}

const told = { movie, show, album, book: reading, comic: reading, game };
/** Everything the row of stats on the page of `id` is made of. Friends are only in it with what they share. */
export async function statsOf(userId: string, id: string, signal?: AbortSignal): Promise<Stats> {
  return withReadCancellation(signal, async () => {
    const [work] = await rows<{ kind: string; category: 'screen' | 'music' | 'game' | 'book' | 'comic' }>(sql`select kind,category from works where id=${id}`);
    if (!work || !(work.kind in told)) throw new DomainError('There is nothing to say about this.', 404, 'not_found');
    const config = await getFeatureConfig(userId);
    requireEnabledCategory(config, work.category);
    const kind = work.kind as Stats['kind'], friends = config.features.social ? await friendsOf(userId, work.category) : [], stats = await told[kind](userId, id, friends);
    const named = new Set([...stats.times, ...(stats.on ?? []), ...(stats.most ?? [])].map(({ who }) => who).filter(Boolean)), people = friends.filter(({ id }) => named.has(id)).slice(0, FRIENDS), kept = new Set<string | undefined>([undefined, ...people.map(({ id }) => id)]);
    const only = <One extends { who?: string }>(all: One[]) => all.filter(({ who }) => kept.has(who));
    return { ...stats, kind, people: people.map(({ id, name, art }) => ({ id, name, art })), times: only(stats.times), on: stats.on && only(stats.on), most: stats.most && only(stats.most) };
  });
}
