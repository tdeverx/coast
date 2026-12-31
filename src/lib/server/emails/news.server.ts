// What stands in someone's newsletter: everything of their week or month, looked up when it goes out. A part they switched off, or where nothing happened, is empty.
import { sql } from 'drizzle-orm';
import { recordedWatches } from '#lib/core/tracking/recorded-watches.server.js';
import { yourRows } from '#lib/recommendations/your-rows.server.js';
import { find } from '#lib/automations/steps.js';
import type { MediaView } from '#lib/ui/types.js';
import { getDb } from '../db';
import { getFeatureConfig } from '../features';
import { categoryEnabled } from '#lib/experimental.js';
import { automation } from '../automations/store.server';
import { mediaViewsForIds, permittedMediaSources } from '../queries/media';
import { viewingRecency } from '../queries/viewing-recency';
import type { Reader } from './kinds.server';
import { artFor, type Art } from './art.server';
import { date, dayAt, later, long, momentAt, month, time, weekday } from './times';
import { knownMinutes, titleOf } from './titles.server';
import type { News } from './words';
import { followedAs } from '#lib/catalogue/show-links.server.js';

type Every = 'week' | 'month';
type Span = { every: Every; reader: Reader; from: Date; to: Date; /** Until when what comes is told. */ until: Date };
const rows = async <T extends Record<string, unknown>>(query: ReturnType<typeof sql>) => Array.from(await getDb().execute<T>(query) as Iterable<T>);
/** by hand: an email of more than about 100 KB is cut off by some mail apps, so what is left of a very full month is only counted */
const POSTERS = 9, NAMES = 60, BARS = 5, SHOWS = 12, LOVED = 6, TONIGHT = 4, DAYS = 12, LEAVING = 12;
const between = (at: ReturnType<typeof sql>, { from, to }: Span) => sql`${at}>=${from.toISOString()}::timestamptz and ${at}<${to.toISOString()}::timestamptz`;
const places = (all: { season: number; episode: number }[]) => {
  const seasons = [...Map.groupBy(all.toSorted((a, b) => a.season - b.season || a.episode - b.episode), ({ season }) => season)];
  if (seasons.length > 1) return `${seasons.length} seasons`;
  const [season, some] = seasons[0]!, numbers = some.map(({ episode }) => episode), [first, last] = [numbers[0]!, numbers.at(-1)!];
  return `S${season} ${numbers.length === 1 ? `E${first}` : numbers.length === 2 ? `E${first}, E${last}` : last - first === numbers.length - 1 ? `E${first} to E${last}` : ''}`.trim();
};

/** The time it is about: up to the hour it goes out for a week, and the whole month before for a month. */
export function spanOf(every: Every, day: string, zone: string) {
  if (every === 'week') { const to = momentAt(day, 16, zone); return { from: momentAt(later(day, -7), 16, zone), to, until: momentAt(later(day, 7), 16, zone) }; }
  const next = `${later(day, 32).slice(0, 8)}01`;
  return { from: momentAt(`${later(day, -1).slice(0, 8)}01`, 0, zone), to: momentAt(day, 0, zone), until: momentAt(next, 0, zone) };
}
async function watchedIn(span: Span) {
  const { reader, every } = span, all = await rows<{ kind: string; at: string; title: string; minutes: number }>(sql`select w.kind,w.occurred_at::text as at,coalesce(show.title,m.title) as title,coalesce(e.runtime_minutes,m.runtime_minutes,0)::int as minutes from (${recordedWatches(reader.id)}) w
    join media m on m.id=w.media_id left join episodes e on e.media_id=w.media_id left join media show on show.id=e.show_id where w.occurred_at_known and ${between(sql`w.occurred_at`, span)}`);
  const sum = (some: typeof all) => some.reduce((total, { minutes }) => total + minutes, 0);
  const most = (by: (one: (typeof all)[number]) => string) => [...Map.groupBy(all, by)].map(([name, some]) => ({ name, minutes: sum(some) })).filter(({ minutes }) => minutes).sort((a, b) => b.minutes - a.minutes || a.name.localeCompare(b.name));
  return { hours: Math.round(sum(all) / 60), movies: all.filter(({ kind }) => kind === 'movie').length, episodes: all.filter(({ kind }) => kind === 'episode').length,
    watched: every === 'month' ? most(({ title }) => title).slice(0, BARS) : [], most: every === 'month' ? most(({ at }) => `${weekday(new Date(at), reader.zone)}s`)[0]?.name : undefined };
}
/** What can be played since then: whole titles that weren't there before, and episodes of shows that were. */
async function arrivedIn(whole: Span) {
  const user = whole.reader.id;
  // What was there when Coast began to keep this all has that one moment, and is no news.
  const [begun] = await rows<{ at: string | null }>(sql`select min(arrived_at)::text as at from provider_items`), span = { ...whole, from: new Date(Math.max(whole.from.getTime(), begun?.at ? new Date(begun.at).getTime() + 1 : 0)) };
  const all = await rows<{ id: string; show: string | null; season: number | null; episode: number | null; name: string; fresh: boolean; follows: boolean }>(sql`with mine as materialized (select distinct media_id from (${permittedMediaSources(user)}) permitted),
      came as materialized (select i.media_id,min(i.arrived_at) as at from provider_items i where i.kind in ('movie','episode') and i.arrived_at is not null group by i.media_id having ${between(sql`min(i.arrived_at)`, span)})
    select came.media_id as id,e.show_id as show,e.season_number as season,e.episode_number as episode,m.title as name,
      e.show_id is null or not exists(select 1 from episodes o join provider_items i on i.media_id=o.media_id where o.show_id=e.show_id and i.kind='episode' and (i.arrived_at<${span.from.toISOString()}::timestamptz or i.arrived_at is null and exists(select 1 from availability a where a.provider_item_id=i.id))) as fresh,
      e.show_id is not null and not coalesce(t.dropped,false) and (coalesce(t.watchlist or t.collected or t.watched or t.position_seconds>0 or t.completed_episodes>0,false)
        or exists(select 1 from episodes o join tracking_state seen on seen.media_id=o.media_id and seen.user_id=${user} where o.show_id in ${followedAs(sql`e.show_id`, user)} and (seen.watched or seen.position_seconds>0))) as follows
    from came join mine on mine.media_id=came.media_id join media m on m.id=came.media_id left join episodes e on e.media_id=came.media_id and not e.is_special left join media show on show.id=e.show_id left join tracking_state t on t.user_id=${user} and t.media_id=e.show_id
    where not m.catalogue_excluded and not coalesce(show.catalogue_excluded,false) and (m.kind='movie' or e.media_id is not null) order by came.at desc,m.title`);
  return { fresh: [...new Set(all.filter(({ fresh }) => fresh).map(({ id, show }) => show ?? id))],
    shows: [...Map.groupBy(all.filter((one) => one.show && one.follows && !one.fresh), ({ show }) => show!)].map(([id, some]) => ({ id, all: some.map(({ name, season, episode }) => ({ name, season: season ?? 1, episode: episode ?? 1 })) })) };
}
/** What friends gave a good rating in that time, as far as each of them lets this one see. */
const lovedIn = (span: Span) => rows<{ id: string; by: string[]; stars: number }>(sql`select r.media_id as id,array_agg(u.username order by r.value desc,u.username) as by,round(avg(r.value)::numeric*2)/2 as stars from friendships f join users u on u.id=case when f.user_a=${span.reader.id}::uuid then f.user_b else f.user_a end and not u.disabled
    join ratings r on r.user_id=u.id and r.value>=4 and ${between(sql`r.updated_at`, span)} join media m on m.id=r.media_id and m.kind in ('movie','show') and not m.catalogue_excluded
  where ${span.reader.id}::uuid in (f.user_a,f.user_b) and f.state='accepted' and coast_feature_enabled(u.id,'social') and social_visible(u.id,${span.reader.id}::uuid,'ratings','screen')
  group by r.media_id order by count(*) desc,avg(r.value) desc,r.media_id limit ${LOVED}`);
/** Something for a free evening: what they stopped in the middle, what a friend told them of, and what they kept. One of each before a second. */
async function tonightFor(user: string, social: boolean) {
  // A pin touches the shelf timestamp. Rank by actual viewing and saving dates.
  const savedAt = sql`(select max(e.occurred_at) from tracking_events e where e.user_id=t.user_id and e.media_id=t.media_id
    and e.applied and e.occurred_at_known and e.action='watchlist' and e.value is distinct from false)`;
  const [half, tips, kept] = await Promise.all([
    rows<{ id: string; left: number }>(sql`select t.media_id as id,((t.duration_seconds-t.position_seconds)/60)::int as left from tracking_state t join media on media.id=t.media_id and media.kind='movie' and not media.catalogue_excluded
      cross join lateral (select ${viewingRecency(user, sql`t.media_id`)} as at offset 0) activity
      where t.user_id=${user} and not t.watched and not t.dropped
      and t.duration_seconds>0 and t.position_seconds between t.duration_seconds*0.1 and t.duration_seconds*0.9 and activity.at>now()-interval '90 days' and t.media_id in (select media_id from (${permittedMediaSources(user)}) p) order by activity.at desc,t.media_id limit 2`),
    social ? rows<{ id: string; from: string }>(sql`select t.work_id as id,u.username as from from social_recommendations t join users u on u.id=t.sender_id and not u.disabled where t.recipient_id=${user} and t.state='pending' and t.work_id in (select media_id from (${permittedMediaSources(user)}) p) order by t.created_at desc limit 2`) : [],
    rows<{ id: string }>(sql`select t.media_id as id from tracking_state t join media on media.id=t.media_id and media.kind in ('movie','show') and not media.catalogue_excluded where t.user_id=${user} and t.watchlist and not t.watched and not t.dropped and coalesce(t.position_seconds,0)=0
      and t.media_id in (select media_id from (${permittedMediaSources(user)}) p) order by ${savedAt} desc nulls last,t.media_id limit 2`)]);
  const ways = [half.map(({ id, left }) => ({ id, why: 'You didn’t finish it', left })), tips.map(({ id, from }) => ({ id, why: `${from} told you about it`, left: undefined })), kept.map(({ id }) => ({ id, why: 'You kept it for later', left: undefined }))];
  const all = [0, 1].flatMap((i) => ways.flatMap((way) => way[i] ?? []));
  return all.filter(({ id }, i) => all.findIndex((one) => one.id === id) === i).slice(0, TONIGHT);
}
/** An automation asks before it lets a title go. Until when, and which: the ones that wait for this person. */
async function leavingFor(user: string) {
  const all: { id: string; until: Date }[] = [];
  for (const { of, step, title, since } of await rows<{ of: string; step: string; title: string; since: string | null }>(sql`select automation_id as of,at_step as step,about->>'title' as title,about->'since'->>at_step as since from automation_runs where state='asking' and about->>'person'=${user} and about->>'title' is not null and at_step is not null order by created_at limit 50`)) {
    const found = find((await automation(of))?.steps ?? [], step), asks = found?.list[found.at], until = asks?.block === 'keep' && since ? new Date(Date.parse(since) + +asks.set.days! * 86_400_000) : undefined;
    if (until && until > new Date()) all.push({ id: title, until });
  }
  return all.sort((a, b) => a.until.getTime() - b.until.getTime()).slice(0, LEAVING);
}
async function comingFor({ reader, to, until }: Span, features: { planning: boolean; parties: boolean }) {
  const { zone, id: user } = reader, start = new Date(Math.max(to.getTime(), Date.now())), all: { at: string; name: string; line: string }[] = [], today = dayAt(start, zone), end = dayAt(until, zone);
  if (features.parties) for (const { at, name, title, host } of await rows<{ at: string; name: string | null; title: string; host: string | null }>(sql`select p.starts_at::text as at,p.name,coalesce(m.title,a.title,b.title) as title,case when p.user_id<>${user} then u.username end as host from media_plans p join users u on u.id=p.user_id left join media m on m.id=(p.titles->>0)::uuid left join music_works a on a.id=(p.titles->>0)::uuid left join reading_works b on b.id=(p.titles->>0)::uuid
      where p.state='scheduled' and p.slots='[]'::jsonb and p.starts_at>=${start.toISOString()}::timestamptz and p.starts_at<${until.toISOString()}::timestamptz and (p.user_id=${user} or exists(select 1 from media_plan_guests g where g.plan_id=p.id and g.user_id=${user} and g.answer<>'no')) order by p.starts_at`))
    all.push({ at: dayAt(new Date(at), zone), name: name ?? title, line: `${host ? `Party with ${host}` : 'Your party'}, ${time(new Date(at), zone)}` });
  if (features.planning) {
    const url = new URL('coast:/'), found: { day: string; item: MediaView }[] = [];
    url.searchParams.set('from', start.toISOString()); url.searchParams.set('to', until.toISOString());
    const { coming } = await yourRows(user, 'coming', url, AbortSignal.timeout(20_000)) as { coming: { at?: string; on?: string; item: MediaView }[] };
    for (const { at, on, item } of coming) { const day = at ? dayAt(new Date(at), zone) : on!; if (day >= today && day < end) found.push({ day, item }); }
    // Several episodes on one day are one line.
    for (const some of Map.groupBy(found, ({ day, item }) => `${day} ${item.kind === 'episode' ? item.showId ?? item.showTitle : item.id}`).values()) {
      const { day, item } = some[0]!, episodes = some.filter((one) => one.item.kind === 'episode').map((one) => ({ season: one.item.seasonNumber ?? 1, episode: one.item.episodeNumber ?? 1 }));
      all.push({ at: day, name: item.showTitle && item.kind === 'episode' ? item.showTitle : item.title, line: episodes.length ? places(episodes) : `${item.kind.charAt(0).toUpperCase()}${item.kind.slice(1)}` });
    }
  }
  return [...Map.groupBy(all.sort((a, b) => a.at.localeCompare(b.at)), ({ at }) => at)].slice(0, DAYS).map(([day, some]) => { const noon = momentAt(day, 12, zone); return { day: weekday(noon, zone).slice(0, 3), date: String(Number(day.slice(8))), all: some.slice(0, 8).map(({ name, line }) => ({ name, line })) }; });
}

/** Nothing when there is nothing to tell, so nobody gets an empty one. */
export async function newsOf(reader: Reader, every: Every, day: string): Promise<News | undefined> {
  const { zone, id: user } = reader, span: Span = { every, reader, ...spanOf(every, day, zone) }, config = await getFeatureConfig(user);
  if (!categoryEnabled(config, 'screen')) return undefined;
  const { social, planning, parties } = config.features;
  const [seen, came, loves, evening, leaves, coming] = await Promise.all([watchedIn(span), arrivedIn(span), social ? lovedIn(span) : [], tonightFor(user, social), leavingFor(user), comingFor(span, { planning, parties })]);
  const cards = new Map((await mediaViewsForIds(user, [...came.fresh.slice(0, POSTERS + 1 + NAMES), ...came.shows.map(({ id }) => id), ...[...loves, ...evening, ...leaves].map(({ id }) => id)])).map((item) => [item.id, item]));
  const art: Art = artFor(user), known = <T extends { id: string }>(all: T[]) => all.flatMap((one) => { const item = cards.get(one.id); return item ? [{ ...one, item }] : []; });
  const seasons = new Map((await rows<{ id: string; many: number }>(sql`select e.show_id as id,count(distinct e.season_number)::int as many from episodes e where e.show_id in (select jsonb_array_elements_text(${JSON.stringify(came.fresh)}::jsonb)::uuid) and e.season_number>0 and e.media_id in (select media_id from (${permittedMediaSources(user)}) p) group by 1`)).map(({ id, many }) => [id, many]));
  const news = known(came.fresh.map((id) => ({ id }))), leads = news.find(({ item }) => item.backdrop), pictured = new Set(news.filter((one) => one !== leads && one.item.poster).slice(0, POSTERS));
  const row = async <T extends { id: string; item: MediaView }, R>(all: T[], more: (one: T) => R) => Promise.all(all.map(async (one) => ({ ...await titleOf(reader, one.item, ['row'], art), ...more(one) })));
  // Every episode for itself in a week, as long as there are few. One line per show otherwise.
  const single = every === 'week' && came.shows.reduce((sum, { all }) => sum + all.length, 0) <= SHOWS;
  const shows = (await Promise.all(known(came.shows).slice(0, SHOWS).map(async ({ item, all }) => { const title = await titleOf(reader, item, ['row'], art); return single ? all.toReversed().map((one) => ({ title, line: one.name, end: places([one]) })) : [{ title, line: all.length === 1 ? all[0]!.name : `${all.length} new episodes`, end: places(all) }]; }))).flat();
  const [fresh, loved, tonight, leaving] = await Promise.all([
    Promise.all(news.map((one) => titleOf(reader, one.item, one === leads ? ['wide'] : pictured.has(one) ? ['poster'] : [], art, seasons.get(one.id)))),
    row(known(loves), ({ by, stars }) => ({ by, stars: Number(stars) })), row(known(evening), ({ why, left, item }) => ({ why, end: left ? `${long(left)} left` : knownMinutes(item) && item.kind === 'movie' ? long(knownMinutes(item)) : '' })),
    row(known(leaves), ({ until }) => ({ until: date(until, zone), act: reader.at('/for-you?notifications=true') }))]);
  if (![seen.movies + seen.episodes, fresh.length, shows.length, loved.length, leaving.length, coming.length].some(Boolean)) return undefined;
  const last = new Date(span.to.getTime() - 1);
  return { every, span: `${every === 'week' && month(span.from, zone) === month(last, zone) ? date(span.from, zone).split(' ')[0] : date(span.from, zone)} to ${date(last, zone)}`, month: month(span.from, zone), next: month(span.to, zone), ...seen,
    fresh, beyond: Math.max(0, came.fresh.length - (POSTERS + 1 + NAMES)), shows, loved, tonight, leaving, coming,
    wall: await art.wall([...news, ...known(came.shows), ...known(loves), ...known(evening)].map(({ item }) => item).filter(({ poster }, i, all) => poster && all.findIndex((one) => one.id === all[i]!.id) === i)), href: reader.at('/for-you') };
}
