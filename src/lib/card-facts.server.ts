import * as v from 'valibot';
import { sql, type SQL } from 'drizzle-orm';
import { askedBadges, maxCardFacts, type AskedBadge, type CardFacts, type CardFactsAnswer } from './card-facts';
import { categoryEnabled } from '#lib/experimental.js';
import { effectiveReleaseDate } from '#lib/catalogue/metadata/release-date.server.js';
import { audioLanguage } from '#lib/playback/quality.js';
import { getDb } from '#lib/server/db/index.js';
import { withReadCancellation } from '#lib/server/db/read-cancellation.js';
import { getFeatureConfig } from '#lib/server/features.js';
import { visibleTitles } from '#lib/server/auth/home-limits.server.js';
import { friendDiscovery } from '#lib/social/insights.server.js';

const uuid = v.pipe(v.string(), v.uuid());
const idsSchema = v.pipe(v.array(uuid), v.maxLength(maxCardFacts));
const wantsSchema = v.pipe(v.array(v.picklist(askedBadges)), v.maxLength(askedBadges.length));
/** In days: how long it lies before it was left, how far off its next episode is before it is away, and how far back what is played over and over counts. */
const LEFT = 30, AWAY = 14, LATELY = 14;
/** So many friends had it on lately, and so often one of its tracks was played. */
const SEVERAL = 2, OFTEN = 5;
type Config = Awaited<ReturnType<typeof getFeatureConfig>>;
type Row<Value> = { id: string; value: Value };

/** What the badges someone placed say about these titles. Everything in it is their own, or what a friend shows them. */
export async function cardFacts(userId: string, url: URL, signal?: AbortSignal): Promise<CardFactsAnswer> {
  const list = (name: string) => [...new Set((url.searchParams.get(name) ?? '').split(',').filter(Boolean))];
  const ids = await visibleTitles(userId, v.parse(idsSchema, list('ids'))), wants = new Set(v.parse(wantsSchema, list('want')));
  if (!ids.length || !wants.size) return {};
  const config = await getFeatureConfig(userId), { features } = config;
  const all = sql`${`{${ids.join(',')}}`}::uuid[]`, found: CardFactsAnswer = {};
  const add = async <Key extends keyof CardFacts>(key: Key, rows: Promise<Iterable<Row<NonNullable<CardFacts[Key]>>>>) => {
    for (const { id, value } of await rows) (found[id] ??= {})[key] = value;
  };
  const any = (...badges: AskedBadge[]) => badges.some((badge) => wants.has(badge));
  const { screen, social } = features, music = categoryEnabled(config, 'music');
  await withReadCancellation(signal, () => Promise.all([
    any('trophies', 'nearly') && categoryEnabled(config, 'game') && add('trophies', trophies(userId, all)),
    any('page') && categoryEnabled(config, 'reading') && add('page', pages(userId, all)),
    any('new') && screen && add('fresh', fresh(userId, all, config)),
    any('ahead') && screen && social && add('ahead', ahead(userId, all)),
    any('planned') && features.planning && add('planned', planned(userId, all)),
    any('notes') && features.parties && add('notes', notes(userId, all)),
    any('wanted') && social && add('wanted', wanted(userId, all)),
    any('popular') && social && add('popular', popular(userId, ids)),
    any('subtitles') && screen && add('silent', silent(userId, all, config.subtitleLanguages)),
    any('finale') && screen && add('finale', finales(all)),
    any('gaps') && screen && add('gaps', gaps(userId, all, config)),
    any('stopped') && screen && add('stopped', stopped(userId, all)),
    any('back') && screen && add('back', back(all)),
    any('repeat') && music && add('repeat', repeated(userId, all)),
    any('unheard') && music && add('unheard', unheard(userId, all)),
  ]));
  return found;
}

/** What this is a part of: the show and season of an episode, the albums of a track. So a card can tell that what plays belongs to it. */
export async function cardParents(id: string): Promise<{ ids: string[] }> {
  const rows = await getDb().execute<{ id: string }>(sql`
    select show_id as id from episodes where media_id=${v.parse(uuid, id)}
    union select season_id from episodes where media_id=${id} and season_id is not null
    union select parent_id from media_relationships where child_id=${id} and kind='contains'`);
  return { ids: Array.from(rows, (row) => row.id) };
}

const read = async <Value>(query: SQL): Promise<Row<Value>[]> => Array.from(await getDb().execute(query)) as Row<Value>[];
const day = (value: Date | string) => new Date(value).toISOString();

/** The friends of someone and what each of them shows, asked once for each. */
const friendsOf = (userId: string) => sql`friends as materialized (
  select u.id,u.username from friendships link join users u on u.id=case when link.user_a=${userId}::uuid then link.user_b else link.user_a end
  where ${userId}::uuid in (link.user_a,link.user_b) and link.state='accepted' and not u.disabled and coast_feature_enabled(u.id,'social')
)`;
/** Someone can play this one right now. */
const here = (userId: string, id: SQL) => sql`exists(select 1 from availability a join provider_connections c on c.id=a.connection_id join provider_instances p on p.id=c.instance_id
  where a.user_id=${userId} and c.user_id=${userId} and a.media_id=${id} and a.state='available' and c.status='connected' and p.enabled)`;

/** What Steam says or someone ticked off themselves, of the version of the game they have most of. */
const trophies = (userId: string, ids: SQL) => read<{ got: number; of: number }>(sql`
  with versions as (select root.id as root,g.id from unnest(${ids}) root(id) join games g on g.id=root.id or g.group_root_id=root.id),
  mine as (
    select p.achievement_id,bool_or(p.unlocked) as unlocked from game_achievement_progress p
    join game_achievements g on g.id=p.achievement_id join versions on versions.id=g.game_id
    join game_account_state a on a.account_id=p.account_id and a.game_id=g.game_id and a.app_id=g.app_id
    join provider_connections c on c.sync_account_id=a.account_id join provider_instances i on i.id=c.instance_id
    where c.user_id=${userId} and c.status='connected' and i.provider='steam' and i.enabled group by p.achievement_id
  ), counted as (
    select versions.root,g.app_id,count(*)::int as many,count(*) filter(where coalesce(own.unlocked,mine.unlocked,false))::int as got
    from versions join game_achievements g on g.game_id=versions.id left join mine on mine.achievement_id=g.id
    left join game_achievement_states own on own.achievement_id=g.id and own.user_id=${userId} group by versions.root,g.game_id,g.app_id
  ) select distinct on (root) root as id,jsonb_build_object('got',got,'of',many) as value from counted where got>0 order by root,got desc,many`);

const pages = (userId: string, ids: SQL) => read<{ at: number; of: number }>(sql`
  select work_id as id,jsonb_build_object('at',page,'of',total_pages) as value from reading_progress
  where user_id=${userId} and work_id=any(${ids}) and state='reading' and page>0 and total_pages>0`);

/** Someone had seen all there was, and then more came out. */
const fresh = (userId: string, ids: SQL, { metadataSource }: Config) => read<number>(sql`
  with last as materialized (
    select e.show_id,max(t.last_watched_at) as at from show_episodes e join tracking_state t on t.media_id=e.media_id and t.user_id=${userId} and t.watched
    where e.show_id=any(${ids}) and not e.is_special and not exists(select 1 from tracking_state show where show.media_id=e.show_id and show.user_id=${userId} and show.dropped)
    group by e.show_id having max(t.last_watched_at) is not null
  ), waiting as (
    select e.show_id,last.at,${effectiveReleaseDate(sql`e.media_id`, metadataSource)}::date as released from last join show_episodes e on e.show_id=last.show_id and not e.is_special and e.season_number>0
    left join tracking_state t on t.media_id=e.media_id and t.user_id=${userId} where not coalesce(t.watched,false)
  ) select show_id as id,count(*)::int as value from waiting where released<=(now() at time zone 'UTC')::date
  group by show_id having bool_and(released>at::date)`);

/** The nearest one ahead, of friends who show both what they watched and how far they are. */
const ahead = (userId: string, ids: SQL) => read<{ name: string; by: number }>(sql`
  with ${friendsOf(userId)}, open as materialized (
    select * from friends where social_visible(id,${userId}::uuid,'activity','screen') and social_visible(id,${userId}::uuid,'progress','screen')
  ), seen as (
    select e.show_id,t.user_id,count(*)::int as many from show_episodes e join tracking_state t on t.media_id=e.media_id and t.watched and (t.user_id=${userId} or t.user_id in (select id from open))
    where e.show_id=any(${ids}) and not e.is_special group by e.show_id,t.user_id
  ) select distinct on (theirs.show_id) theirs.show_id as id,jsonb_build_object('name',open.username,'by',theirs.many-mine.many) as value
  from seen mine join seen theirs on theirs.show_id=mine.show_id and theirs.many>mine.many join open on open.id=theirs.user_id
  where mine.user_id=${userId} order by theirs.show_id,theirs.many,open.username`);

const planned = async (userId: string, ids: SQL) => Array.from(await read<Date | string>(sql`
  select work_id as id,min(starts_at) as value from media_plans where user_id=${userId} and work_id=any(${ids}) and state='scheduled' and starts_at>now() group by work_id`), ({ id, value }) => ({ id, value: day(value) }));

/** Only from parties someone was at, also once their room is gone. */
const notes = (userId: string, ids: SQL) => read<number>(sql`
  select m.media_id as id,count(*)::int as value from synced_messages m where m.media_id=any(${ids}) and m.kind='message' and not m.hidden
    and (exists(select 1 from synced_participants p where p.room_id=m.room_id and p.user_id=${userId} and p.heartbeat_at is not null)
      or exists(select 1 from party_nights n where n.room_id=m.room_id and n.user_id=${userId}))
  group by m.media_id`);

const wanted = (userId: string, ids: SQL) => read<number>(sql`
  with ${friendsOf(userId)}, open as materialized (
    select friends.id,category from friends cross join (select distinct category from works where id=any(${ids})) asked where social_visible(friends.id,${userId}::uuid,'collection',category)
  ) select t.media_id as id,count(*)::int as value from tracking_state t join works w on w.id=t.media_id join open on open.id=t.user_id and open.category=w.category
  where t.media_id=any(${ids}) and t.watchlist group by t.media_id`);

/** Among friends, as the row of the same name has it. What everyone else here watches is theirs. */
async function popular(userId: string, ids: string[]) {
  return (await friendDiscovery(userId)).filter(({ workId, friends }) => friends >= SEVERAL && ids.includes(workId)).map(({ workId }) => ({ id: workId, value: true as const }));
}

/** Every file has to be known down to its subtitles, and the language of each of those, or nothing is said. */
async function silent(userId: string, ids: SQL, usual: string[]) {
  const [own] = await getDb().execute<{ languages: string[] | null }>(sql`select settings->'subtitleLanguages' as languages from users where id=${userId}`);
  const mine = new Set((own?.languages ?? usual).map((one: string) => audioLanguage(one)).filter(Boolean));
  if (!mine.size) return [];
  const rows = Array.from(await read<(string | null)[] | null>(sql`
    select a.media_id as id,case when jsonb_typeof(a.source->'MediaStreams')='array' and exists(select 1 from jsonb_array_elements(a.source->'MediaStreams') any_stream where any_stream->>'Type'='Video')
      then (select coalesce(jsonb_agg(stream->>'Language'),'[]'::jsonb) from jsonb_array_elements(a.source->'MediaStreams') stream where stream->>'Type'='Subtitle') end as value
    from availability a join provider_connections c on c.id=a.connection_id join provider_instances p on p.id=c.instance_id
    where a.user_id=${userId} and c.user_id=${userId} and a.media_id=any(${ids}) and a.state='available' and c.status='connected' and p.enabled`));
  const speaks = new Set(rows.filter(({ value }) => !value || value.some((one) => { const language = audioLanguage(one ?? undefined); return !language || mine.has(language); })).map(({ id }) => id));
  return [...new Set(rows.map(({ id }) => id))].filter((id) => !speaks.has(id)).map((id) => ({ id, value: true as const }));
}

/** Trakt says which one it is. Without that it is the last of its season only once another season is there or the show is over, since more could still come. */
const finales = (ids: SQL) => read<true>(sql`
  select e.media_id as id,true as value from episodes e
  left join lateral (select snapshot.raw->'facts'->>'episodeType' as kind from metadata_snapshots snapshot where snapshot.media_id=e.media_id and snapshot.raw->'facts'->>'episodeType' is not null order by snapshot.updated_at desc,snapshot.id limit 1) told on true
  where e.media_id=any(${ids}) and not e.is_special and e.season_number>0 and case when told.kind is not null then told.kind in ('season_finale','series_finale')
    else e.episode_number>1 and not exists(select 1 from episodes later where later.show_id=e.show_id and later.season_number=e.season_number and later.episode_number>e.episode_number)
      and (exists(select 1 from metadata_snapshots show where show.media_id=e.show_id and lower(show.raw->'facts'->>'status') in ('ended','canceled','cancelled')) or exists(select 1 from show_episodes later where later.show_id=e.show_id and later.season_number>e.season_number and not later.is_special)) end`);

/** Of a show or a collection someone has something of. What came out today still has the day to arrive. */
const gaps = (userId: string, ids: SQL, { metadataSource }: Config) => read<number>(sql`
  with parts as materialized (
    select e.show_id as id,e.media_id as part from show_episodes e where e.show_id=any(${ids}) and not e.is_special and e.season_number>0
    union all select r.parent_id,r.child_id from media_relationships r join media m on m.id=r.child_id and m.kind='movie' where r.parent_id=any(${ids}) and r.kind='collection'
  ), known as materialized (select parts.id,part,${here(userId, sql`part`)} as here from parts join media m on m.id=part and not m.catalogue_excluded)
  select id,count(*) filter(where not here and ${effectiveReleaseDate(sql`part`, metadataSource)}::date<(now() at time zone 'UTC')::date)::int as value from known
  where id in (select id from known where here) group by id having count(*) filter(where not here and ${effectiveReleaseDate(sql`part`, metadataSource)}::date<(now() at time zone 'UTC')::date)>0`);

/** Begun, not finished, and not on for a while. */
const stopped = async (userId: string, ids: SQL) => Array.from(await read<Date | string>(sql`
  select * from (
    select t.media_id as id,coalesce(t.last_watched_at,t.updated_at) as value from tracking_state t join media m on m.id=t.media_id and m.kind in ('movie','episode')
    where t.user_id=${userId} and t.media_id=any(${ids}) and t.position_seconds>0 and not t.watched and not t.dropped
    union all
    select e.show_id,max(coalesce(t.last_watched_at,t.updated_at)) from show_episodes e left join tracking_state t on t.media_id=e.media_id and t.user_id=${userId} and (t.watched or t.position_seconds>0)
    where e.show_id=any(${ids}) and not e.is_special and not exists(select 1 from tracking_state show where show.media_id=e.show_id and show.user_id=${userId} and show.dropped)
    group by e.show_id having bool_or(t.media_id is not null) and exists(select 1 from show_episodes other left join tracking_state done on done.media_id=other.media_id and done.user_id=${userId} where other.show_id=e.show_id and not other.is_special and not coalesce(done.watched,false) and ${here(userId, sql`other.media_id`)})
  ) lay where value<now()-${LEFT}*interval '1 day'`), ({ id, value }) => ({ id, value: day(value) }));

/** TMDB names the day of the next episode once it is announced. One that is on every week is not away. */
const back = (ids: SQL) => read<string>(sql`
  select id,value from (
    select distinct on (snapshot.media_id) snapshot.media_id as id,snapshot.raw->'facts'->'nextEpisode'->>'date' as value from metadata_snapshots snapshot
    where snapshot.media_id=any(${ids}) and snapshot.provider='tmdb' and snapshot.raw->'facts'->'nextEpisode'->>'date' ~ '^\\d{4}-\\d{2}-\\d{2}$' order by snapshot.media_id,snapshot.updated_at desc,snapshot.id
  ) next where value>to_char(now()+${AWAY}*interval '1 day','YYYY-MM-DD')`);

const tracksOf = (ids: SQL) => sql`tracks as materialized (select r.parent_id as album,r.child_id as track from media_relationships r join music_works w on w.id=r.child_id and w.kind='track' where r.parent_id=any(${ids}) and r.kind='contains')`;
const repeated = (userId: string, ids: SQL) => read<true>(sql`
  with ${tracksOf(ids)}, plays as (
    select album,track from tracks join music_listens l on l.track_id=track and l.user_id=${userId} and l.occurred_at_known and l.occurred_at>=now()-${LATELY}*interval '1 day' group by album,track having count(*)>=${OFTEN}
  ) select distinct album as id,true as value from plays`);
/** Of an album someone has begun, when all that is on it is known. */
const unheard = (userId: string, ids: SQL) => read<number>(sql`
  with ${tracksOf(ids)}, heard as (
    select album,exists(select 1 from music_listens l where l.user_id=${userId} and l.track_id=track) or exists(select 1 from music_progress p where p.user_id=${userId} and p.track_id=track and p.play_count>0) as heard
    from tracks join music_works a on a.id=album and a.membership_complete
  ) select album as id,count(*) filter(where not heard)::int as value from heard group by album having bool_or(heard) and not bool_and(heard)`);
