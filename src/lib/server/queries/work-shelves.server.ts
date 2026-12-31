import { inArray, sql, type SQL } from 'drizzle-orm';
import * as v from 'valibot';
import { booksHeardBy, heardBy } from '#lib/audiobooks/access.server.js';
import { audiobookCards } from '#lib/audiobooks/query.server.js';
import { collectionIds, workCards } from '#lib/collection/query.server.js';
import { ownedGameAvailable } from '#lib/games/availability.server.js';
import { libraryTypeEnabled, libraryTypes, type LibraryType } from '#lib/library-types.js';
import type { ShelfAnswer } from '#lib/screen-pages.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import { homeLimit } from '../auth/home-limits.server';
import { getDb } from '../db';
import { withReadCancellation } from '../db/read-cancellation';
import * as s from '../db/schema';
import { enabledCategories } from '../experimental';
import { getFeatureConfig } from '../features';
import { AppError } from '../security/errors';
import { PAGE_SIZE } from './pagination';
import { among } from './screen-pages.server';
import { begunBy, outOf, keptOf, shelfOf, type Found } from './shelf.server';

export const workTypes = ['music', 'book', 'comic', 'game'] as const satisfies LibraryType[];
export type WorkType = (typeof workTypes)[number];
const idsSchema = v.pipe(v.array(v.pipe(v.string(), v.uuid())), v.maxLength(PAGE_SIZE));
const here = (userId: string) => sql`select a.media_id from availability a join provider_connections c on c.id=a.connection_id join provider_instances i on i.id=c.instance_id
  where a.user_id=${userId} and c.user_id=${userId} and a.state='available' and c.status='connected' and i.enabled`;
/** The parts of music. The others are one thing each. */
export const musicParts = ['album', 'artist', 'track'] as const;
type Part = (typeof musicParts)[number];
/** What someone heard any of. */
const heard = (me: string) => sql`(select track_id from music_listens where user_id=${me} union select track_id from music_progress where user_id=${me} and play_count>0)`;
const hears: Record<Part, (me: string) => SQL> = {
  track: heard,
  album: (me) => sql`(select r.parent_id from media_relationships r where r.kind='contains' and r.child_id in ${heard(me)})`,
  artist: (me) => sql`(select c.artist_id from music_credits c where c.work_id in ${heard(me)})`,
};
/** An artist is here with an album of their own. Someone who only sings along on one is not. */
const plays = (me: string, part: Part) => (part === 'artist' ? sql`m.id in (select c.artist_id from music_credits c where c.role='album-artist' and c.work_id in (${here(me)}))` : sql`m.id in (${here(me)})`);
/** Which there are, whether each can be played and how far someone is in it. `of`: which of them, by whether it can be played. */
type Which = (id: SQL, here: SQL) => SQL;
const sources = {
  music: (me: string, of: Which, part: Part) => sql`select m.id,m.title as name,m.year,w.created_at as added,case when m.id in ${hears[part](me)} then 2 else 0 end as seen,null::text as rest,${plays(me, part)} as here
    from music_works m join works w on w.id=m.id where m.kind=${part} and ${of(sql`m.id`, plays(me, part))}`,
  // Something to hear that is no book Coast knows stands among them by itself.
  book: (me: string, of: Which) => sql`${reading(me, 'book', of, sql` or r.id in (${booksHeardBy(me)})`)}
    union all select b.id,b.title as name,b.year,b.created_at as added,case when p.finished_at is not null then 2 when p.seconds>0 then 1 else 0 end as seen,null::text as rest,true as here
    from audiobooks b left join audiobook_progress p on p.audiobook_id=b.id and p.user_id=${me} where b.work_id is null and b.id in (${heardBy(me)}) and ${of(sql`b.id`, sql`true`)}`,
  comic: (me: string, of: Which) => reading(me, 'comic', of),
  game: (me: string, of: Which) => sql`select g.id,g.title as name,extract(year from g.release_date)::int as year,g.created_at as added,
      coalesce((select case when bool_or(p.status='completed') then 2 when bool_or(p.status<>'planned') then 1 else 0 end from game_playthroughs p where p.user_id=${me} and coast_game_root(p.game_id)=g.id),0) as seen,
      (select case when p.status in ('paused','dropped') then p.status end from game_playthroughs p where p.user_id=${me} and coast_game_root(p.game_id)=g.id order by p.created_at desc,p.id desc limit 1) as rest,${ownedGameAvailable(me, 'g')} as here
    from games g where g.group_root_id is null and ${of(sql`g.id`, ownedGameAvailable(me, 'g'))}`,
} satisfies Record<WorkType, (me: string, of: Which, part: Part) => SQL>;
function reading(me: string, kind: 'book' | 'comic', of: Which, heard = sql``) {
  const can = sql`(r.id in (${here(me)})${heard})`;
  return sql`select r.id,r.title as name,r.published_year as year,w.created_at as added,case when p.state='completed' then 2 when p.state is null or p.state='planned' then 0 else 1 end as seen,
      case when p.state in ('paused','dropped') then p.state end as rest,${can} as here
    from reading_works r join works w on w.id=r.id left join reading_progress p on p.work_id=r.id and p.user_id=${me} where coalesce(p.shelf_kind,r.kind)=${kind} and ${of(sql`r.id`, can)}`;
}
async function allow(userId: string, type: WorkType) {
  if (!libraryTypeEnabled(await getFeatureConfig(userId), type)) throw new AppError(403, 'This medium is turned off.', 'feature_disabled');
}

/** Every album, artist, song, book, comic or game someone has, with only what it takes to choose and to sort. `kept`: all of them in their Collection instead and what else they began, and whether each can be played. */
export async function workShelf(userId: string, type: string | null, signal?: AbortSignal, { part, kept = false }: { part?: string | null; kept?: boolean } = {}): Promise<ShelfAnswer> {
  const which = v.parse(v.picklist(workTypes), type), of = v.parse(v.picklist(musicParts), part ?? 'album');
  await allow(userId, which);
  // A managed profile's own books to hear are held to its home where they are looked up.
  const limit = await homeLimit(userId, sql`found.id`), shown = limit && sql`where ${limit} or found.id in (${heardBy(userId)})`;
  return withReadCancellation(signal, async () => {
    const reads = which === 'book' || which === 'comic';
    // Someone can have put a book among their comics, so both are looked through.
    const ids = kept ? await collectionIds(userId, reads ? 'reading' : which, which === 'music' ? [of] : reads ? ['book', 'comic'] : [which]) : undefined;
    const rows = Array.from(await getDb().execute(sql`select found.*,rated.value as stars,${keptOf(userId, sql`found.id`)} as kept from (${sources[which](userId, (id, here) => (ids ? sql`(${among(id, ids)} or ${id}=any(array(${begunBy(userId, which)})))` : here), of)}) found
      left join ratings rated on rated.media_id=found.id and rated.user_id=${userId} left join tracking_state on tracking_state.media_id=found.id and tracking_state.user_id=${userId} ${shown ?? sql``} order by found.added,found.id`), (row) => row as Found);
    return shelfOf(userId, ids ? outOf(rows, ids) : rows.map((row) => ({ ...row, here: null })), reads ? 'reading' : which);
  });
}

/** The cards of these, whatever each of them is, in this order. */
export async function worksCards(userId: string, asked: string | null, signal?: AbortSignal): Promise<{ items: ShelfItem[] }> {
  const ids = v.parse(idsSchema, (asked ?? '').split(',').filter(Boolean)), config = await getFeatureConfig(userId);
  if (!libraryTypes.some((type) => libraryTypeEnabled(config, type))) throw new AppError(403, 'This medium is turned off.', 'feature_disabled');
  return withReadCancellation(signal, async () => {
    const known = ids.length ? await getDb().select({ id: s.works.id, on: enabledCategories(sql`${s.works.category}`, config).mapWith(Boolean) }).from(s.works).where(inArray(s.works.id, ids)) : [], have = new Map(known.map(({ id, on }) => [id, on]));
    const [cards, heard] = await Promise.all([workCards(userId, userId, ids.filter((id) => have.get(id))), libraryTypeEnabled(config, 'book') ? audiobookCards(userId, ids.filter((id) => !have.has(id))) : []]);
    const by = new Map<string, ShelfItem>([...cards.map((card) => [('workId' in card && card.workId) || card.id, card] as const), ...heard.map((card) => [card.id, card] as const)]);
    return { items: ids.flatMap((id) => by.get(id) ?? []) };
  });
}
