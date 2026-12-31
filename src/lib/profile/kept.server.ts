import { sql } from 'drizzle-orm';
import { recordedWatches } from '#lib/core/tracking/recorded-watches.server.js';
import { getDb } from '#lib/server/db/index.js';
import { withReadCancellation } from '#lib/server/db/read-cancellation.js';
import { getFeatureConfig, requireFeature } from '#lib/server/features.js';
import { mediaViewsForIds } from '#lib/server/queries/media.js';
import { requireVisible } from '#lib/social/privacy.server.js';
import { homeLimit } from '#lib/server/auth/home-limits.server.js';
import { AppError } from '#lib/server/security/errors.js';
import { inSight, type HomePage } from './home.server';
import { longestRun, type Kept, type KeptAnswer, type Run } from './kept';

/** Two or three times is not yet something someone keeps up. */
const ENOUGH = 4;
/** In hours: what is watched after midnight still belongs to the evening before. */
const NIGHT_ENDS = 4;
/** How many titles of a run are tried for one with a wide picture. */
const TRIED = 12;
const FRIDAY = 5;

type Found = Omit<Kept, 'art'> & { from: string[] };

/** What someone keeps up, counted by the clock where they live. A missed night starts a new run and takes nothing from the longest one. `home`: it is a managed profile. */
export async function keptUp(ownerId: string, viewerId: string, signal: AbortSignal, home?: HomePage): Promise<KeptAnswer> {
  if (home && !home.parts) throw new AppError(404, 'This profile is outside its hours.');
  const eyes = home ? ownerId : viewerId;
  await requireFeature(viewerId, 'screen');
  await requireVisible(ownerId, eyes, 'activity', 'screen');
  await requireVisible(ownerId, eyes, 'insights', 'screen');
  return withReadCancellation(signal, async () => {
    const config = await getFeatureConfig(ownerId), zone = await zoneOf(ownerId);
    const [watched, friends, directors] = await Promise.all([
      nightsWatched(ownerId, zone), !home && config.features.parties && config.features.social ? weeksWithFriends(ownerId, viewerId, zone) : [], newDirectors(ownerId, zone),
    ]);
    signal.throwIfAborted();
    const fridays = watched.filter((night) => night.movie && new Date(night.day).getUTCDay() === FRIDAY);
    const found = [run('nights', watched, 1), run('fridays', fridays, 7), friends[0], directors].filter((one): one is Found => !!one && one.many >= ENOUGH);
    const cards = new Map((await mediaViewsForIds(viewerId, await inSight(viewerId, home, [...new Set(found.flatMap(({ from }) => from))]))).map((card) => [card.id, card]));
    return {
      kept: found.flatMap(({ from, ...one }) => {
        const all = from.flatMap((id) => cards.get(id) ?? []), card = all.find(({ backdrop }) => backdrop) ?? all[0];
        return card ? [{ ...one, art: { id: card.id, poster: card.poster, backdrop: card.backdrop, artwork: card.artwork, artworkSources: card.artworkSources, available: card.available, canOpen: card.canOpen } }] : [];
      }),
    };
  });
}

/** Where they live, as their browser last said it. Before that the days are those of UTC. */
async function zoneOf(ownerId: string) {
  const [row] = await getDb().execute<{ zone: string }>(sql`
    select coalesce((select name from pg_timezone_names where name=u.settings->>'timeZone'),'UTC') as zone from users u where u.id=${ownerId}`);
  return row?.zone ?? 'UTC';
}

/** The day an evening belongs to. */
const nightOf = (at: ReturnType<typeof sql>, zone: string) => sql`((${at} at time zone ${zone}) - make_interval(hours => ${NIGHT_ENDS}))::date`;

type Night = { day: string; media: string; movie: string | null };
/** Every night with something watched on it, and the last title of each. Only a watch with a known date has a night. */
async function nightsWatched(ownerId: string, zone: string): Promise<Night[]> {
  const limit = await homeLimit(ownerId, sql`w.media_id`);
  return Array.from(await getDb().execute<Night>(sql`
    with watched as (select ${nightOf(sql`w.occurred_at`, zone)} as day,w.kind,coalesce(e.show_id,w.media_id) as media,w.occurred_at
      from (${recordedWatches(ownerId)}) w left join episodes e on e.media_id=w.media_id where w.occurred_at_known ${limit ? sql`and ${limit}` : sql``})
    select day::text as day,(array_agg(media order by occurred_at desc,media))[1] as media,(array_agg(media order by occurred_at desc,media) filter(where kind='movie'))[1] as movie
    from watched group by day order by day`)) as Night[];
}
/** Titles of a run, the newest first. */
const during = ({ first, last }: Run, nights: { day: string; media: string }[]) => [...new Set(nights.filter(({ day }) => day >= first && day <= last).reverse().map(({ media }) => media))].slice(0, TRIED);
function run(kind: 'nights' | 'fridays', nights: Night[], apart: number): Found | undefined {
  const best = longestRun(nights.map(({ day }) => day), apart);
  return best && { kind, many: best.many, last: best.last, from: during(best, kind === 'fridays' ? nights.map(({ day, movie }) => ({ day, media: movie! })) : nights) };
}

type Party = { friend: string; username: string; avatar: string | null; seen: boolean; week: string; day: string; media: string };
/** Weeks in a row with a watch party, for the friend with the most. A friend whoever looks may not see stays without a name. */
async function weeksWithFriends(ownerId: string, viewerId: string, zone: string): Promise<Found[]> {
  const rows = Array.from(await getDb().execute<Party>(sql`
    with nights as (
      select room_id as id,user_id,media_id,started_at from party_nights
      union
      select r.id,p.user_id,r.media_id,r.created_at from synced_rooms r join synced_participants p on p.room_id=r.id and p.heartbeat_at is not null where r.ended_at is not null and r.media_id is not null
    )
    select other.user_id as friend,u.username,u.settings->'profile'->>'avatar' as avatar,social_visible(u.id,${viewerId}::uuid,'details') as seen,
      date_trunc('week',${nightOf(sql`mine.started_at`, zone)})::date::text as week,${nightOf(sql`mine.started_at`, zone)}::text as day,mine.media_id as media
    from nights mine join media m on m.id=mine.media_id and not m.catalogue_excluded
    join nights other on other.id=mine.id and other.user_id<>mine.user_id
    join users u on u.id=other.user_id and not u.disabled
    join friendships f on f.state='accepted' and f.user_a=least(mine.user_id,other.user_id) and f.user_b=greatest(mine.user_id,other.user_id)
    where mine.user_id=${ownerId} order by mine.started_at,mine.id`)) as Party[];
  const each = Map.groupBy(rows, ({ friend }) => friend);
  return [...each.values()].flatMap((nights): Found[] => {
    const best = longestRun(nights.map(({ week }) => week), 7), one = nights[0]!;
    if (!best) return [];
    const within = nights.filter(({ week }) => week >= best.first && week <= best.last);
    return [{ kind: 'weeks', many: best.many, last: within.at(-1)!.day, from: during({ ...best, last: within.at(-1)!.day }, within), ...(one.seen && { friend: { username: one.username, avatar: one.avatar } }) }];
  }).sort((a, b) => b.many - a.many || b.last.localeCompare(a.last));
}

/** Directors of movies someone saw this year and of none they saw before it. One seen on a day nobody knows counts as seen before. */
async function newDirectors(ownerId: string, zone: string): Promise<Found | undefined> {
  const limit = await homeLimit(ownerId, sql`w.media_id`);
  const [row] = await getDb().execute<{ many: number; last: string | null; media: string[] | null }>(sql`
    with watched as materialized (
      select w.media_id as id,${nightOf(sql`min(case when w.occurred_at_known then w.occurred_at else '-infinity' end)`, zone)} as day
      from (${recordedWatches(ownerId)}) w where w.kind='movie' ${limit ? sql`and ${limit}` : sql``} group by w.media_id
    ), directed as (
      select watched.id,watched.day,credit->>'id' as director from watched
      join metadata_snapshots snapshot on snapshot.media_id=watched.id and snapshot.provider='tmdb'
      cross join lateral jsonb_array_elements(case when jsonb_typeof(snapshot.raw->'facts'->'credits')='array' then snapshot.raw->'facts'->'credits' else '[]'::jsonb end) credit
      where credit->>'role'='Director' and credit->>'id' is not null
    ), met as (select director,min(day) as day,(array_agg(id order by day,id))[1] as id from directed group by director),
    fresh as (select * from met where day>=date_trunc('year',${nightOf(sql`now()`, zone)}::timestamp)::date)
    select count(*)::int as many,max(day)::text as last,array_agg(id order by day desc,id) as media from fresh`);
  return row?.last ? { kind: 'directors', many: row.many, last: row.last, from: [...new Set<string>(row.media ?? [])].slice(0, TRIED) } : undefined;
}
