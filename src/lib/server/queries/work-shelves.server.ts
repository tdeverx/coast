import { inArray, sql, type SQL } from 'drizzle-orm';
import * as v from 'valibot';
import { heardBy } from '#lib/audiobooks/access.server.js';
import { audiobookCards } from '#lib/audiobooks/query.server.js';
import { workCards } from '#lib/collection/query.server.js';
import { ownedGameAvailable } from '#lib/games/availability.server.js';
import { libraryTypeEnabled, type LibraryType } from '#lib/library-types.js';
import { byName, type Seen, type ShelfAnswer } from '#lib/screen-pages.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import { getDb } from '../db';
import { withReadCancellation } from '../db/read-cancellation';
import * as s from '../db/schema';
import { getFeatureConfig } from '../features';
import { AppError } from '../security/errors';
import { PAGE_SIZE } from './pagination';
import { genresOf } from './screen-pages.server';

export const workTypes = ['music', 'book', 'comic', 'game'] as const satisfies LibraryType[];
export type WorkType = (typeof workTypes)[number];
const idsSchema = v.pipe(v.array(v.pipe(v.string(), v.uuid())), v.maxLength(PAGE_SIZE));
const here = (userId: string) => sql`select a.media_id from availability a join provider_connections c on c.id=a.connection_id join provider_instances i on i.id=c.instance_id
  where a.user_id=${userId} and c.user_id=${userId} and a.state='available' and c.status='connected' and i.enabled`;
/** Which there are, and how far someone is in each. What a source says a book is about is far too much to choose from, so those have no genres. */
const sources = {
  music: (me: string) => sql`select m.id,m.title as name,m.year,w.created_at as added,m.genres,0 as seen from music_works m join works w on w.id=m.id where m.kind='album' and m.id in (${here(me)})`,
  // Something to hear that is no book Coast knows stands among them by itself.
  book: (me: string) => sql`${reading(me, 'book', sql` or r.id in (select b.work_id from audiobooks b where b.id in (${heardBy(me)}))`)}
    union all select b.id,b.title as name,b.year,b.created_at as added,null::text[] as genres,case when p.finished_at is not null then 2 when p.seconds>0 then 1 else 0 end as seen
    from audiobooks b left join audiobook_progress p on p.audiobook_id=b.id and p.user_id=${me} where b.work_id is null and b.id in (${heardBy(me)})`,
  comic: (me: string) => reading(me, 'comic'),
  game: (me: string) => sql`select g.id,g.title as name,extract(year from g.release_date)::int as year,g.created_at as added,g.genres,
      coalesce((select case when bool_or(p.status='completed') then 2 when bool_or(p.status<>'planned') then 1 else 0 end from game_playthroughs p where p.user_id=${me} and coast_game_root(p.game_id)=g.id),0) as seen
    from games g where g.group_root_id is null and ${ownedGameAvailable(me, 'g')}`,
} satisfies Record<WorkType, (me: string) => SQL>;
function reading(me: string, kind: 'book' | 'comic', heard = sql``) {
  return sql`select r.id,r.title as name,r.published_year as year,w.created_at as added,null::text[] as genres,case when p.state='completed' then 2 when p.state is null or p.state='planned' then 0 else 1 end as seen
    from reading_works r join works w on w.id=r.id left join reading_progress p on p.work_id=r.id and p.user_id=${me} where coalesce(p.shelf_kind,r.kind)=${kind} and (r.id in (${here(me)})${heard})`;
}
async function allow(userId: string, types: WorkType[]) {
  const config = await getFeatureConfig(userId);
  if (!types.some((type) => libraryTypeEnabled(config, type))) throw new AppError(403, 'This medium is turned off.', 'feature_disabled');
}

/** Every album, book, comic or game someone has, with only what it takes to choose and to sort. */
export async function workShelf(userId: string, type: string | null, signal?: AbortSignal): Promise<ShelfAnswer> {
  const which = v.parse(v.picklist(workTypes), type);
  await allow(userId, [which]);
  return withReadCancellation(signal, async () => {
    type Found = { id: string; name: string; year: number | null; added: Date | string; genres: string[] | null; seen: Seen; stars: number | null };
    const rows = Array.from(await getDb().execute(sql`select found.*,rated.value as stars from (${sources[which](userId)}) found left join ratings rated on rated.media_id=found.id and rated.user_id=${userId} order by found.added,found.id`), (row) => row as Found);
    const { genres, at } = genresOf(rows);
    return { genres, titles: rows.map(({ id, name, year, added, genres, seen, stars }) => ({ id, name, year: year ?? undefined, added: new Date(added).toISOString(), stars: stars ?? undefined, seen: Number(seen) as Seen, genres: at(genres) })).sort(byName) };
  });
}

/** The cards of these, in this order. */
export async function worksCards(userId: string, asked: string | null, signal?: AbortSignal): Promise<{ items: ShelfItem[] }> {
  const ids = v.parse(idsSchema, (asked ?? '').split(',').filter(Boolean));
  await allow(userId, [...workTypes]);
  return withReadCancellation(signal, async () => {
    const known = ids.length ? await getDb().select({ id: s.works.id }).from(s.works).where(inArray(s.works.id, ids)) : [], have = new Set(known.map(({ id }) => id));
    const [cards, heard] = await Promise.all([workCards(userId, userId, ids.filter((id) => have.has(id))), libraryTypeEnabled(await getFeatureConfig(userId), 'book') ? audiobookCards(userId, ids.filter((id) => !have.has(id))) : []]);
    const by = new Map<string, ShelfItem>([...cards.map((card) => [('workId' in card && card.workId) || card.id, card] as const), ...heard.map((card) => [card.id, card] as const)]);
    return { items: ids.flatMap((id) => by.get(id) ?? []) };
  });
}
