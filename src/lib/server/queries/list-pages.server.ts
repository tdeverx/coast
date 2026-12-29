import * as v from 'valibot';
import { and, eq, inArray, sql, type SQL } from 'drizzle-orm';
import type { ListAnswer, ListEntry, ListHead, ListsAnswer } from '#lib/list-pages.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import { getListHeader } from '#lib/core/lists/service.server.js';
import { getDb } from '../db';
import { withReadCancellation } from '../db/read-cancellation';
import * as s from '../db/schema';
import { enabledCategories } from '../experimental';
import { homeLimit } from '../auth/home-limits.server';
import { getFeatureConfig } from '../features';
import { libraryGenres, libraryScreenSource } from './library';
import { entryCards } from './lists';
import { PAGE_SIZE } from './pagination';
import { minutes, own, seenOf } from './screen-pages.server';
import { genresOf, keptOf, restOf, titleOf, type Found } from './shelf.server';

const idsSchema = v.pipe(v.array(v.pipe(v.string(), v.uuid())), v.maxLength(PAGE_SIZE));
/** by hand: how many of a list stand in its row */
const START = 20;
type Config = Awaited<ReturnType<typeof getFeatureConfig>>;
/** Of what is not watched: read, played or heard to its end, or begun. */
const done = (userId: string) => sql`case
  when exists(select 1 from reading_progress r where r.user_id=${userId} and r.work_id=${s.works.id} and r.state='completed') or exists(select 1 from music_listens l where l.user_id=${userId} and l.track_id=${s.works.id})
    or (select p.status from game_playthroughs p where p.user_id=${userId} and coast_game_root(p.game_id)=${s.works.id} order by p.created_at desc,p.id desc limit 1)='completed' then 2
  when exists(select 1 from reading_progress r where r.user_id=${userId} and r.work_id=${s.works.id} and r.state<>'planned') or exists(select 1 from game_playthroughs p where p.user_id=${userId} and coast_game_root(p.game_id)=${s.works.id} and p.status<>'planned') then 1 else 0 end`;
/** Of the same: put away for now, or for good. */
const away = (userId: string) => sql`coalesce((select case when r.state in ('paused','dropped') then r.state end from reading_progress r where r.user_id=${userId} and r.work_id=${s.works.id}),
  (select case when p.status in ('paused','dropped') then p.status end from game_playthroughs p where p.user_id=${userId} and coast_game_root(p.game_id)=${s.works.id} order by p.created_at desc,p.id desc limit 1))`;
const seen = (userId: string) => sql`case when ${s.media.id} is null then ${done(userId)} else ${seenOf(userId)} end`;
/** Entries of lists with their work, whatever that is, as far as its kind is switched on. */
const from = (userId: string, config: Config, where: SQL) => sql`from ${s.listItems} join ${s.lists} on ${s.lists.id}=${s.listItems.listId} and ${s.lists.userId}=${userId} join ${s.works} on ${s.works.id}=${s.listItems.mediaId}
  left join ${s.media} on ${s.media.id}=${s.works.id} left join ${s.games} on ${s.games.id}=${s.works.id} left join ${s.musicWorks} on ${s.musicWorks.id}=${s.works.id} left join ${s.readingWorks} on ${s.readingWorks.id}=${s.works.id}
  left join ${s.trackingState} on ${own(userId)} left join ratings rated on rated.media_id=${s.works.id} and rated.user_id=${userId} where ${and(enabledCategories(sql`${s.works.category}`, config), where)}`;

/** One list and everything in it, with only what it takes to choose, to sort and to group. */
export async function wholeList(userId: string, id: string, signal?: AbortSignal): Promise<ListAnswer> {
  const list = await getListHeader(userId, id), config = await getFeatureConfig(userId), limit = await homeLimit(userId, sql`${s.works.id}`);
  return withReadCancellation(signal, async () => {
    type Placed = Found & { work: string; kind: string; chapter: string | null };
    const rows = Array.from(await getDb().execute(sql`select ${s.listItems.id} as id,${s.works.id} as work,${s.works.kind} as kind,coalesce(${s.media.title},${s.games.title},${s.musicWorks.title},${s.readingWorks.title}) as name,
      coalesce(${s.media.year},extract(year from ${s.games.releaseDate})::int,${s.musicWorks.year},${s.readingWorks.publishedYear}) as year,coalesce(${minutes},round(${s.musicWorks.durationSeconds}/60)::int) as minutes,
      ${s.listItems.addedAt} as added,rated.value as stars,${seen(userId)} as seen,case when ${s.media.id} is null then ${away(userId)} else ${restOf} end as rest,${keptOf(userId, sql`${s.works.id}`)} as kept,case when ${s.media.id} is not null then ${libraryScreenSource(userId, 'all', true)} end as here,${s.listItems.chapter} as chapter,
      coalesce(case when ${s.media.id} is not null then ${libraryGenres(config)} end,${s.games.genres},${s.musicWorks.genres}) as genres
      ${from(userId, config, and(eq(s.listItems.listId, id), limit)!)} order by ${s.listItems.position},${s.listItems.addedAt},${s.listItems.id}`), (row) => row as Placed);
    const { genres, at } = genresOf(rows);
    const titles = rows.map(({ work, kind, chapter, ...row }): ListEntry => ({ ...titleOf(row), work, kind, chapter: chapter ?? undefined, genres: at(row.genres) }));
    return { list: { ...headOf(list), many: titles.length, seen: titles.filter((one) => one.seen === 2).length, chapters: list.chapters }, titles, genres };
  });
}
const headOf = ({ id, name, description, playlist, layout }: Pick<typeof s.lists.$inferSelect, 'id' | 'name' | 'description' | 'playlist' | 'layout'>): Omit<ListHead, 'many' | 'seen'> => ({ id, name, description: description ?? undefined, playlist, layout });

/** Every list someone made with the start of each. One with nothing in it is there too. */
export async function listRows(userId: string, signal?: AbortSignal): Promise<ListsAnswer> {
  const config = await getFeatureConfig(userId), limit = await homeLimit(userId, sql`${s.works.id}`);
  return withReadCancellation(signal, async () => {
    const db = getDb(), lists = await db.select().from(s.lists).where(eq(s.lists.userId, userId));
    const rows = await db.execute<{ list: string; many: number; seen: number; ids: string[] }>(sql`
      with entries as (select ${s.listItems.listId} as list,${s.listItems.id} as id,${seen(userId)} as seen,row_number() over (partition by ${s.listItems.listId} order by ${s.listItems.position},${s.listItems.addedAt},${s.listItems.id}) as place ${from(userId, config, limit ?? sql`true`)})
      select list,count(*)::int as many,count(*) filter (where seen=2)::int as seen,array_agg(id order by place) filter (where place<=${START}) as ids from entries group by list`);
    const by = new Map(Array.from(rows, (row) => [row.list, row]));
    return { lists: lists.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime() || a.id.localeCompare(b.id)).map((list) => { const { many = 0, seen = 0, ids = [] } = by.get(list.id) ?? {}; return { ...headOf(list), many, seen, ids }; }) };
  });
}

/** The cards of these entries, from one list or from several, in this order. */
export async function listCards(userId: string, ids: string | null, signal?: AbortSignal): Promise<{ items: ShelfItem[] }> {
  const asked = v.parse(idsSchema, (ids ?? '').split(',').filter(Boolean));
  if (!asked.length) return { items: [] };
  return withReadCancellation(signal, async () => {
    const rows = await getDb().select({ id: s.listItems.mediaId, entryId: s.listItems.id, list: s.lists.id, playlist: s.lists.playlist }).from(s.listItems).innerJoin(s.lists, eq(s.lists.id, s.listItems.listId))
      .where(and(eq(s.lists.userId, userId), inArray(s.listItems.id, asked)));
    const groups = Map.groupBy(rows, ({ list }) => list), found = new Map<string, ShelfItem>();
    for (const [id, all] of groups) for (const item of await entryCards(userId, userId, { id, playlist: all[0]!.playlist }, all.map(({ id, entryId }) => ({ id, entryId })))) if (item.entryId) found.set(item.entryId, item);
    return { items: asked.flatMap((id) => found.get(id) ?? []) };
  });
}
