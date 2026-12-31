import { and, asc, eq, sql } from 'drizzle-orm';
import { madeBy, makerLogos } from '#lib/catalogue/maker-facts.server.js';
import { minutesOf } from '#lib/worlds/order.js';
import { titleMedia } from '#lib/worlds/match.server.js';
import { chosen, playable } from '#lib/worlds/shown.server.js';
import type { WorldAnswer, WorldBrief, WorldTitle } from '#lib/worlds/model.js';
import type { MediaView } from '#lib/ui/types.js';
import { getConfig } from '../config';
import { getDb } from '../db';
import * as s from '../db/schema';
import { getFeatureConfig } from '../features';
import { AppError } from '../security/errors';
import { mediaViewsForIds, permittedMediaSources } from './media';

const COVERS = 12;
/** A world of which someone has one title is a movie with a long story, not a place to go. */
const ENOUGH = 2;

/** Whether there are any for this person at all. */
const open = async (viewer: string) => (await getConfig()).worlds && (await getFeatureConfig(viewer)).features.screen;

/**
 * Every title of the worlds with what this viewer has of it and has seen of it. `media_id` is the title itself or the
 * season, `root_id` the movie or the show.
 */
const entriesOf = (viewer: string, world?: string) => sql`
  matched as materialized (
    select t.id, ${titleMedia(sql`t`)} as root_id, t.runtime_minutes, t.episodes from universe_titles t
    where exists(select 1 from universe_entries e where e.title_id=t.id ${world ? sql`and e.universe_id=${world}` : sql``})
  ), permitted as materialized (select distinct p.media_id from (${permittedMediaSources(viewer)}) p
  ), entries as materialized (
    select e.*, root.id as root_id, matched.runtime_minutes, (matched.episodes->>e.season::text)::int as season_episodes,
      (select sum(n.value::int)::int from jsonb_each_text(matched.episodes) n where n.key<>'0') as all_episodes,
      case when root.id is null then null when e.season is null then root.id else season.media_id end as media_id
    from universe_entries e left join matched on matched.id=e.title_id
    left join media root on root.id=matched.root_id and not root.catalogue_excluded
    left join show_seasons season on season.show_id=root.id and season.season_number=e.season
    ${world ? sql`where e.universe_id=${world}` : sql``}
  ), known as (
    select entries.*, permitted.media_id is not null as have, coalesce(state.watched,false) as seen,
      coalesce(state.last_watched_at,(select max(part.last_watched_at) from show_episodes p join tracking_state part on part.media_id=p.media_id and part.user_id=${viewer}
        where entries.kind<>'movie' and p.show_id=entries.root_id and (entries.season is null or p.season_number=entries.season))) as seen_at
    from entries left join permitted on permitted.media_id=entries.media_id
    left join tracking_state state on state.media_id=entries.media_id and state.user_id=${viewer}
  )`;

/** The worlds this viewer has something of, those with most of it first. */
export async function worldsFor(viewer: string): Promise<WorldBrief[]> {
  if (!await open(viewer)) return [];
  const rows = await getDb().execute<{ id: string; name: string; titles: number; have: number; seen: number; ids: string[] | null }>(sql`
    with ${entriesOf(viewer)}, covers as (
      select universe_id, cover, place, row_number() over(partition by universe_id order by place) as nth from (
        select universe_id, root_id as cover, min(position) as place from known where have group by universe_id, root_id) one
    )
    select u.id, u.name, count(*)::int as titles, count(*) filter(where k.have)::int as have, count(*) filter(where k.seen)::int as seen,
      (select array_agg(c.cover order by c.place) from covers c where c.universe_id=u.id and c.nth<=${COVERS}) as ids
    from universes u join known k on k.universe_id=u.id
    group by u.id, u.name, u.position having coalesce(${chosen(sql`u.id`)}, count(*) filter(where k.have)>=${ENOUGH}) order by count(*) filter(where k.have) desc, u.position, u.id`);
  return Array.from(rows, ({ id, name, titles, have, seen, ids }) => ({ id, name, titles, have, seen, ids: ids ?? [] }));
}

/** The titles of one that this viewer has, each show once, in the world's own order. */
export async function titlesOf(viewer: string, world: string, limit = 40, offset = 0): Promise<{ ids: string[]; total: number }> {
  if (!await open(viewer)) return { ids: [], total: 0 };
  const rows = Array.from(await getDb().execute<{ id: string; total: number }>(sql`
    with ${entriesOf(viewer, world)} select root_id as id, count(*) over()::int as total from known where have and ${chosen(sql`${world}::text`)} is not false
    group by root_id order by min(position), root_id limit ${limit} offset ${offset}`));
  return { ids: rows.map(({ id }) => id), total: rows[0]?.total ?? 0 };
}

/** One whole world: its parts, orders and routes, and every title with what this viewer knows of it. */
export async function worldData(viewer: string, id: string): Promise<WorldAnswer> {
  const db = getDb();
  const [world] = await open(viewer) ? await db.select().from(s.worlds).where(and(eq(s.worlds.id, id), sql`coalesce(${chosen(sql`${id}::text`)}, exists(select 1 from (${playable}) p where p.universe_id=${id}))`)).orderBy(asc(s.worlds.id)).limit(1) : [];
  if (!world) throw new AppError(404, 'This world was not found.');
  type Row = Omit<WorldTitle, 'item' | 'minutes' | 'seenAt' | 'titleId' | 'out'> & { title_id: string; released: string | null; media_id: string | null; root_id: string | null; runtime_minutes: number | null; season_episodes: number | null; all_episodes: number | null; seen_at: Date | string | null };
  const rows = Array.from(await db.execute<Row>(sql`with ${entriesOf(viewer, id)} select known.*, to_char(out,'YYYY-MM-DD') as released from known order by position`));
  const [cards, logo] = await Promise.all([
    mediaViewsForIds(viewer, rows.flatMap((row) => row.media_id ?? row.root_id ?? []), viewer, true),
    worldLogos(viewer, [{ id, name: world.name, ids: [] }]).then((logos) => logos.get(id) ?? null),
  ]);
  const known = new Map<string, MediaView>(cards.map((item) => [item.id, item]));
  const titles = rows.map((row): WorldTitle => {
    const item = known.get(row.media_id ?? '') ?? known.get(row.root_id ?? '') ?? null;
    return {
      key: row.key, titleId: row.title_id, season: row.season, name: row.name, kind: row.kind, out: row.released, weight: row.weight, strand: row.strand,
      minutes: minutesOf({ kind: row.kind, season: row.season, runtime: row.runtime_minutes ?? (row.season === null && row.kind === 'movie' ? item?.runtimeMinutes : undefined), episodes: row.season === null ? row.all_episodes : row.season_episodes }),
      item, have: row.have, seen: row.seen, seenAt: row.seen_at && new Date(row.seen_at).toISOString(),
    };
  });
  const { description, url, name, strands, orders, routes } = world;
  return { id, name, description, url, logo, strands, orders, routes, titles };
}

/** What a world, a collection or a studio is called without the word for what it is. */
const plainly = (name: ReturnType<typeof sql>) => sql`regexp_replace(lower(btrim(${name})),'\\s*[(\\[]?((cinematic )?universe|collection|world|saga|franchise)[)\\]]?$','')`;
/**
 * Coast ships no logos, so a world has the one of a collection of its name in someone's library, or else of a title of that name in it,
 * or else of the studio that begins with it. `ids`: its titles, without any only a collection is looked for.
 */
export async function worldLogos(viewer: string, worlds: { id: string; name: string; ids: string[] }[]): Promise<Map<string, string>> {
  const logos = new Map<string, string>();
  if (!worlds.length) return logos;
  const asked = sql`(select value->>'id' as id,value->>'name' as name from jsonb_array_elements(${JSON.stringify(worlds.map(({ id, name }) => ({ id, name })))}::text::jsonb)) asked`;
  const inside = sql`(select value->>'id' as world,(value->>'title')::uuid as title from jsonb_array_elements(${JSON.stringify(worlds.flatMap(({ id, ids }) => ids.map((title) => ({ id, title }))))}::text::jsonb)) inside`;
  const rows = Array.from(await getDb().execute<{ world: string; id: string }>(sql`
    select asked.id as world,m.id from ${asked} join media m on m.kind='collection' and not m.catalogue_excluded and ${plainly(sql`m.title`)}=${plainly(sql`asked.name`)}
    union all select asked.id,m.id from ${asked} join ${inside} on inside.world=asked.id join media m on m.id=inside.title and ${plainly(sql`m.title`)}=${plainly(sql`asked.name`)}`));
  const views = new Map((await mediaViewsForIds(viewer, [...new Set(rows.map(({ id }) => id))])).map((item) => [item.id, item]));
  for (const { world, id } of rows) { const logo = views.get(id)?.logo; if (logo && !logos.has(world)) logos.set(world, logo); }
  const left = worlds.filter(({ id, ids }) => ids.length && !logos.has(id));
  if (!left.length) return logos;
  const studios = Array.from(await getDb().execute<{ world: string; name: string }>(sql`
    select distinct on (asked.id) asked.id as world,btrim(made->>'name') as name from ${asked} join ${inside} on inside.world=asked.id
    join metadata_snapshots snapshot on snapshot.media_id=inside.title and snapshot.provider='tmdb',${madeBy('studios')}
    where starts_with(lower(btrim(made->>'name'))||' ',${plainly(sql`asked.name`)}||' ') group by asked.id,2 order by asked.id,count(*) desc,2`));
  const theirs = studios.filter(({ world }) => !logos.has(world)), drawn = await makerLogos('studios', theirs.map(({ world, name }) => ({ name, covers: left.find(({ id }) => id === world)?.ids ?? [] })));
  for (const { world, name } of theirs) { const logo = drawn.get(name); if (logo) logos.set(world, logo); }
  return logos;
}
