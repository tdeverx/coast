import { wholesOf } from '#lib/server/queries/whole-show.js';
import { sql, type SQL } from 'drizzle-orm';
import { inOrder, type Kept, type Seen, type ShelfAnswer, type ShelfTitle } from '#lib/screen-pages.js';
import { heardBy } from '#lib/audiobooks/access.server.js';
import { topicsFor } from '#lib/catalogue/topics.server.js';
import type { DynamicMedium } from '#lib/recommendations/model.js';
import { getDb } from '../db';

/** What every shelf reads of a title, whatever it is. */
export type Found = {
  id: string; name: string; year: number | null; minutes?: number | null; added: Date | string; stars: number | null; seen: Seen | string;
  rest: ShelfTitle['rest'] | null; kept: Kept[]; here?: boolean | null; out?: boolean;
};

/** Whether someone put a movie or a show away. */
export const restOf = sql`case when tracking_state.dropped then 'dropped' when tracking_state.paused then 'paused' end`;
/** What someone did with it. It reads the row `tracking_state` joined for them. */
export const keptOf = (userId: string, id: SQL) => sql`array_remove(array[case when tracking_state.favourite then 'liked' end,case when tracking_state.watchlist then 'later' end,
  case when ${id} in (select entry.media_id from list_items entry join lists mine on mine.id=entry.list_id where mine.user_id=${userId}) then 'listed' end],null)`;

/** What someone began, put in line or keeps track of. Their Collection may leave some of it out, and it is still theirs to go on with. */
export const begunBy = (userId: string, type: string) => (type === 'movie' || type === 'show' ? sql`
    select mine.media_id from (select t.media_id from tracking_state t where t.user_id=${userId} union select q.media_id from up_next q where q.user_id=${userId}) mine
    union select part.show_id from show_episodes part where part.media_id in (select t.media_id from tracking_state t where t.user_id=${userId} union select q.media_id from up_next q where q.user_id=${userId})`
  : type === 'game' ? sql`select coast_game_root(p.game_id) from game_playthroughs p where p.user_id=${userId}`
  : type === 'book' || type === 'comic' ? sql`select p.work_id from reading_progress p where p.user_id=${userId}` : sql`select null::uuid where false`);
/** In their Collection or begun by them. One set to look in: as two, each title was held against the whole line of what they began. */
export const keptOrBegun = (id: SQL, ids: string[], userId: string, type: string) => sql`${id} in (select value::uuid from jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb) union ${begunBy(userId, type)})`;
/** Marks those that are not in the Collection. */
export const outOf = (rows: Found[], ids: string[]) => { const all = new Set(ids); return rows.map((row) => (all.has(row.id) ? row : { ...row, out: true })); };

/** One genre however a source writes it, the one with most titles first, and where those of a title are among them. */
export async function genresOf(ids: string[], category?: DynamicMedium) {
  const labels = await topicsFor(ids, category);
  const many = new Map<string, { name: string; many: number }>();
  for (const id of ids) for (const name of labels.get(id)?.pages ?? []) {
    const key = name.toLowerCase(), had = many.get(key);
    if (had) had.many += 1;
    else many.set(key, { name, many: 1 });
  }
  const genres = [...many].sort(([, a], [, b]) => b.many - a.many || a.name.localeCompare(b.name));
  const place = new Map(genres.map(([key], i) => [key, i]));
  return {
    genres: genres.map(([, { name }]) => name),
    at: (id: string) => (labels.get(id)?.pages ?? []).map(name => place.get(name.toLowerCase())!),
  };
}
export const titleOf = ({ id, name, year, minutes, added, stars, seen, rest, kept, here, out }: Found): Omit<ShelfTitle, 'genres' | 'on'> => ({
  id, name, year: year ?? undefined, minutes: minutes || undefined, added: new Date(added).toISOString(), stars: stars ?? undefined, seen: Number(seen) as Seen,
  rest: rest ?? undefined, kept: kept.length ? kept : undefined, here: here ?? undefined, out: out || undefined,
});

/** Which servers each title is on. Nobody has to choose while there is only one, so then this is not asked. */
async function serversOf(userId: string) {
  const db = getDb(), servers = Array.from(await db.execute<{ id: string; name: string }>(sql`select distinct i.id,i.name from provider_connections c join provider_instances i on i.id=c.instance_id
    where c.user_id=${userId} and c.status='connected' and i.enabled and i.provider in ('jellyfin','steam') order by i.name,i.id`));
  if (servers.length < 2) return undefined;
  const rows = await db.execute<{ id: string; server: string }>(sql`
    select distinct whole.id,c.instance_id as server from availability a join provider_connections c on c.id=a.connection_id join provider_instances i on i.id=c.instance_id
    ${sql.raw(wholesOf('a', 'coast_game_root(a.media_id)'))} where whole.id is not null and a.user_id=${userId} and c.user_id=${userId} and a.state='available' and c.status='connected' and i.enabled
    union select coalesce(b.work_id,b.id),b.instance_id from audiobooks b where b.id in (${heardBy(userId)})
    union select credit.artist_id,c.instance_id from music_credits credit join availability a on a.media_id=credit.work_id join provider_connections c on c.id=a.connection_id join provider_instances i on i.id=c.instance_id
    where credit.role='album-artist' and a.user_id=${userId} and c.user_id=${userId} and a.state='available' and c.status='connected' and i.enabled`);
  const on = new Map<string, string[]>();
  for (const { id, server } of rows) { const had = on.get(id); if (had) had.push(server); else on.set(id, [server]); }
  return { servers, on };
}

/** From A to Z, with the genres and the servers there are to choose from. */
export async function shelfOf(userId: string, rows: Found[], category: DynamicMedium): Promise<ShelfAnswer> {
  const [{ genres, at }, all] = await Promise.all([genresOf(rows.map(row => row.id), category), serversOf(userId)]);
  const servers = all?.servers.filter(({ id }) => rows.some((row) => all.on.get(row.id)?.includes(id))) ?? [], many = servers.length > 1, place = new Map(servers.map(({ id }, i) => [id, i]));
  return {
    genres, ...(many && { servers: servers.map(({ id, name }) => ({ id, name })) }),
    titles: inOrder(rows.map((row) => ({ ...titleOf(row), ...(many && { on: (all!.on.get(row.id) ?? []).flatMap((id) => place.get(id) ?? []) }), genres: at(row.id) }))),
  };
}
