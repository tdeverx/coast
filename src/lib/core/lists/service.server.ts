import { sharedGameId } from '../games/groups.server';
import { enabledCategories } from '#lib/server/experimental.js';
import { homeLimit } from '#lib/server/auth/home-limits.server.js';
import { getFeatureConfig, lockFeaturePolicyInTransaction, requireWorkFeature } from '#lib/server/features.js';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import * as v from 'valibot';
import { getDb, type Database } from '../../server/db';
import { listItems, lists, media, works, games, musicWorks, readingWorks } from '../../server/db/schema';
import { chaptersOf, listLayouts, type Arrangement } from '#lib/list-pages.js';
import { DomainError } from '../errors';
import { enqueueCollectionProjectionInTransaction, enqueueTraktListChangeInTransaction } from '../../sync/changes.server';

const uuidSchema = v.pipe(v.string(), v.uuid());
export const listInputSchema = v.object({
  playlist: v.optional(v.boolean()),
  layout: v.optional(v.picklist(listLayouts)),
  name: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(120)),
  description: v.optional(v.nullable(v.pipe(v.string(), v.maxLength(2000)))),
});
const createListInputSchema = v.object({
  ...listInputSchema.entries,
  mediaId: v.optional(uuidSchema),
  /** Several to start with, in this order. */
  mediaIds: v.optional(v.pipe(v.array(uuidSchema), v.maxLength(500))),
});
const arrangementSchema = v.object({
  chapters: v.pipe(v.array(v.object({ id: uuidSchema, name: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(120)) })), v.maxLength(100)),
  entries: v.pipe(v.array(v.object({ id: uuidSchema, chapter: v.nullish(uuidSchema) })), v.maxLength(10000)),
});
const moveListItemInputSchema = v.object({
  entryId: uuidSchema,
  direction: v.union([v.literal(-1), v.literal(1)]),
});
type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];
async function ownedList(tx: Transaction, userId: string, listId: string) {
  v.parse(uuidSchema, userId);
  v.parse(uuidSchema, listId);
  const [list] = await tx
    .select()
    .from(lists)
    .where(and(eq(lists.id, listId), eq(lists.userId, userId)))
    .for('update');
  if (!list) throw new DomainError('This list was not found.', 404, 'not_found');
  return list;
}
export async function createList(userId: string, raw: v.InferInput<typeof createListInputSchema>) {
  v.parse(uuidSchema, userId);
  const { mediaId, mediaIds, ...input } = v.parse(createListInputSchema, raw);
  return getDb().transaction(async (tx) => {
    const asked = [...(mediaId ? [mediaId] : []), ...(mediaIds ?? [])], shared: string[] = [];
    for (const id of asked) shared.push(await sharedGameId(tx, id));
    // Only a playlist can have a title twice.
    const members = input.playlist ? shared : [...new Set(shared)];
    if (members.length) await lockFeaturePolicyInTransaction(tx,userId);
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId},0))`);
    for (const mediaId of new Set(members)) {
      await requireWorkFeature(tx,userId,mediaId);
      const [item] = await tx.select({ id: works.id, category: works.category }).from(works).where(eq(works.id, mediaId));
      if (!item) throw new DomainError('This title was not found.', 404, 'not_found');
      if (input.playlist && (item.category === 'book' || item.category === 'comic'))
        throw new DomainError('Reading works cannot be added to a playback playlist.');
    }
    const [list] = await tx
      .insert(lists)
      .values({ userId, ...input, layout: input.layout ?? (input.playlist ? 'ranked' : 'letters') })
      .returning();
    if (members.length) await tx.insert(listItems).values(members.map((mediaId, position) => ({ listId: list.id, mediaId, position })));
    await enqueueCollectionProjectionInTransaction(tx,userId);
    await enqueueTraktListChangeInTransaction(tx,userId,list.id);
    return list;
  });
}
export async function updateList(
  userId: string,
  listId: string,
  raw: v.InferInput<typeof listInputSchema>
) {
  const input = v.parse(listInputSchema, raw);
  return getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId},0))`);
    const existing = await ownedList(tx, userId, listId);
    if (input.playlist !== undefined && input.playlist !== existing.playlist)
      throw new DomainError('Create a new playlist to change list type.');
    if (input.name === existing.name && (input.layout === undefined || input.layout === existing.layout) &&
      (input.description === undefined || input.description === existing.description)) return existing;
    const [list] = await tx
      .update(lists)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(lists.id, listId))
      .returning();
    await enqueueTraktListChangeInTransaction(tx,userId,list.id);
    return list;
  });
}
export async function deleteList(userId: string, listId: string) {
  return getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId},0))`);
    await ownedList(tx, userId, listId);
    await tx.delete(lists).where(eq(lists.id, listId));
    await enqueueCollectionProjectionInTransaction(tx,userId);
  });
}
export async function getLists(userId: string) {
  v.parse(uuidSchema, userId);
  return getDb()
    .select({
      id: lists.id,
      name: lists.name,
      description: lists.description,
      source: lists.source,
      playlist: lists.playlist,
      layout: lists.layout,
      createdAt: lists.createdAt,
      updatedAt: lists.updatedAt,
      itemCount: sql<number>`count(${listItems.mediaId}) filter(where exists(select 1 from works w where w.id=${listItems.mediaId} and coast_category_enabled(${userId}::uuid,w.category)))::int`,
    })
    .from(lists)
    .leftJoin(listItems, eq(listItems.listId, lists.id))
    .where(eq(lists.userId, userId))
    .groupBy(lists.id)
    .orderBy(asc(lists.name));
}
/** Ownership-checked header for commands that do not consume list membership. */
export async function getListHeader(userId: string, listId: string) {
  v.parse(uuidSchema, userId);
  v.parse(uuidSchema, listId);
  const [list] = await getDb()
    .select()
    .from(lists)
    .where(and(eq(lists.id, listId), eq(lists.userId, userId)));
  if (!list) throw new DomainError('This list was not found.', 404, 'not_found');
  return list;
}
export async function getList(userId: string, listId: string) {
  const list = await getListHeader(userId, listId);
  const items = await getDb()
    .select({
      entryId: listItems.id,
      item: works,
      screen: media,
      title: sql<string>`coalesce(${media.title},${games.title},${musicWorks.title},${readingWorks.title})`,
      position: listItems.position,
      addedAt: listItems.addedAt,
    })
    .from(listItems)
    .innerJoin(works, eq(works.id, listItems.mediaId))
    .leftJoin(media, eq(media.id, works.id))
    .leftJoin(games, eq(games.id, works.id))
    .leftJoin(musicWorks, eq(musicWorks.id, works.id))
    .leftJoin(readingWorks, eq(readingWorks.id, works.id))
    .where(and(eq(listItems.listId, listId),sql`coast_category_enabled(${userId}::uuid,${works.category})`))
    .orderBy(asc(listItems.position), asc(listItems.addedAt));
  return { ...list, items: items.map(({screen,title,...entry})=>({...entry,item:screen??{...entry.item,title}})) };
}
export async function addListItem(
  userId: string,
  listId: string,
  mediaId: string,
  restorePosition?: number
) {
  v.parse(uuidSchema, mediaId);
  if (restorePosition !== undefined)
    v.parse(v.pipe(v.number(), v.integer(), v.minValue(0)), restorePosition);
  return getDb().transaction(async (tx) => {
    mediaId=await sharedGameId(tx,mediaId);
    await lockFeaturePolicyInTransaction(tx,userId);
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId},0))`);
    const list = await ownedList(tx, userId, listId);
    await requireWorkFeature(tx,userId,mediaId);
    if (!list.playlist) {
      const [existing] = await tx
        .select()
        .from(listItems)
        .where(and(eq(listItems.listId, listId), eq(listItems.mediaId, mediaId)));
      if (existing) return { entryId: existing.id, added: false };
    }
    const [item] = await tx.select({ id: works.id, category: works.category }).from(works).where(eq(works.id, mediaId));
    if (!item) throw new DomainError('This title was not found.', 404, 'not_found');
    if (list.playlist && (item.category === 'book' || item.category === 'comic'))
      throw new DomainError('Reading works cannot be added to a playback playlist.');
    const [maximum] = await tx
      .select({ position: sql<number>`coalesce(max(${listItems.position}), -1)::int` })
      .from(listItems)
      .where(eq(listItems.listId, listId));
    const position =
      !list.playlist && restorePosition !== undefined
        ? Math.min(restorePosition, maximum.position + 1)
        : maximum.position + 1;
    if (position <= maximum.position)
      await tx
        .update(listItems)
        .set({ position: sql`${listItems.position} + 1` })
        .where(and(eq(listItems.listId, listId), sql`${listItems.position} >= ${position}`));
    const [entry] = await tx
      .insert(listItems)
      .values({ listId, mediaId, position })
      .returning({ id: listItems.id });
    await tx.update(lists).set({ updatedAt: new Date() }).where(eq(lists.id, listId));
    await enqueueCollectionProjectionInTransaction(tx,userId);
    await enqueueTraktListChangeInTransaction(tx,userId,listId);
    return { entryId: entry.id, added: true };
  });
}
export async function removeListItem(userId: string, listId: string, entryId: string) {
  v.parse(uuidSchema, entryId);
  return getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId},0))`);
    await ownedList(tx, userId, listId);
    const removed = await tx.delete(listItems)
      .where(and(eq(listItems.listId, listId), eq(listItems.id, entryId)))
      .returning({ id: listItems.id });
    if (!removed.length) return;
    // Preserve the canonical position order and compact gaps in one statement.
    await tx.execute(sql`with positions as (
      select id, (row_number() over (order by position) - 1)::int as position
      from ${listItems} where list_id=${listId}::uuid
    ) update ${listItems} as target set position=positions.position from positions
      where target.list_id=${listId}::uuid and target.id=positions.id
        and target.position is distinct from positions.position`);
    await tx.update(lists).set({ updatedAt: new Date() }).where(eq(lists.id, listId));
    await enqueueCollectionProjectionInTransaction(tx,userId);
    await enqueueTraktListChangeInTransaction(tx,userId,listId);
  });
}
/** A reorder is an exact permutation, preventing hidden item deletion or cross-list insertion. */
export function isExactPermutation(existing: string[], proposed: string[]) {
  const existingIds = new Set(existing);
  return (
    existing.length === proposed.length &&
    new Set(proposed).size === proposed.length &&
    proposed.every((id) => existingIds.has(id))
  );
}
export async function reorderList(userId: string, listId: string, raw: string[]) {
  const entryIds = v.parse(v.pipe(v.array(uuidSchema), v.maxLength(10000)), raw);
  return getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId},0))`);
    await ownedList(tx, userId, listId);
    const existing = await tx
      .select({ id: listItems.id, position: listItems.position })
      .from(listItems)
      .where(eq(listItems.listId, listId));
    if (
      !isExactPermutation(
        existing.map((item) => item.id),
        entryIds
      )
    )
      throw new DomainError(
        'Reordering must include every list item exactly once. Reload the list and try again.',
        409,
        'list_changed'
      );
    const positions = new Map(existing.map((item) => [item.id, item.position]));
    if (entryIds.every((id, position) => positions.get(id) === position)) return;
    // The validated input remains bounded at 10,000 entries; only changed rows write.
    await tx.execute(sql`update ${listItems} as target set position=(proposed.ordinal - 1)::int
      from unnest(array[${sql.join(entryIds.map((id) => sql`${id}::uuid`), sql`, `)}]::uuid[])
        with ordinality as proposed(id, ordinal)
      where target.list_id=${listId}::uuid and target.id=proposed.id
        and target.position is distinct from (proposed.ordinal - 1)::int`);
    await tx.update(lists).set({ updatedAt: new Date() }).where(eq(lists.id, listId));
    await enqueueTraktListChangeInTransaction(tx,userId,listId);
  });
}

/** Move against the complete server-side order, including a neighbour on another page. */
export async function moveListItem(userId: string, listId: string, raw: unknown) {
  const input = v.parse(moveListItemInputSchema, raw);
  return getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId},0))`);
    await ownedList(tx, userId, listId);
    const [current] = await tx
      .select()
      .from(listItems)
      .where(and(eq(listItems.listId, listId), eq(listItems.id, input.entryId)));
    if (!current) throw new DomainError('This list item was not found.', 404, 'not_found');
    const [neighbour] = await tx
      .select()
      .from(listItems)
      .where(
        and(
          eq(listItems.listId, listId),
          input.direction === -1
            ? sql`${listItems.position} < ${current.position}`
            : sql`${listItems.position} > ${current.position}`
        )
      )
      .orderBy(input.direction === -1 ? desc(listItems.position) : asc(listItems.position))
      .limit(1);
    if (!neighbour) return;
    await tx
      .update(listItems)
      .set({
        position: sql`case when ${listItems.id} = ${current.id} then ${neighbour.position} else ${current.position} end`,
      })
      .where(
        and(eq(listItems.listId, listId), sql`${listItems.id} in (${current.id}, ${neighbour.id})`)
      );
    await tx.update(lists).set({ updatedAt: new Date() }).where(eq(lists.id, listId));
    await enqueueTraktListChangeInTransaction(tx,userId,listId);
  });
}

/** All of a list at once: its chapters, and each entry in its place and its chapter. Places follow the chapters, so what plays next is what stands next. */
export async function arrangeList(userId: string, listId: string, raw: Arrangement) {
  const { chapters, entries } = v.parse(arrangementSchema, raw), known = new Set(chapters.map(({ id }) => id));
  const config = await getFeatureConfig(userId), limit = await homeLimit(userId, sql`${works.id}`);
  if (known.size !== chapters.length) throw new DomainError('Each chapter can only be there once.');
  const placed = chaptersOf(chapters, entries.map(({ id, chapter }) => ({ id, chapter: chapter ?? undefined }))).flatMap(({ chapter, entries }) => entries.map(({ id }) => ({ id, chapter: chapter?.id ?? null })));
  return getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId},0))`);
    const list = await ownedList(tx, userId, listId);
    const existing = await tx.select({ id: listItems.id, position: listItems.position, chapter: listItems.chapter, shown: sql<boolean>`coalesce(${and(enabledCategories(sql`${works.category}`, config), limit)},false)` }).from(listItems).innerJoin(works, eq(works.id, listItems.mediaId)).where(eq(listItems.listId, listId)).orderBy(asc(listItems.position), asc(listItems.id));
    // Whoever switched books off does not see those that are in it, and a managed profile not what its home no longer allows, so they stay, after the rest.
    const named = new Set(placed.map(({ id }) => id));
    placed.push(...existing.filter(({ id, shown }) => !shown && !named.has(id)).map(({ id, chapter }) => ({ id, chapter: chapter && known.has(chapter) ? chapter : null })));
    if (!isExactPermutation(existing.map(({ id }) => id), placed.map(({ id }) => id)))
      throw new DomainError('Reordering must include every list item exactly once. Reload the list and try again.', 409, 'list_changed');
    const had = new Map(existing.map((entry) => [entry.id, entry])), moved = placed.some(({ id }, position) => had.get(id)!.position !== position);
    if (!moved && placed.every(({ id, chapter }) => had.get(id)!.chapter === chapter) && JSON.stringify(list.chapters.map(({ id, name }) => [id, name])) === JSON.stringify(chapters.map(({ id, name }) => [id, name]))) return;
    // Only changed rows write, as with an order on its own.
    if (placed.length) await tx.execute(sql`update ${listItems} as target set position=proposed.position,chapter=proposed.chapter
      from jsonb_to_recordset(${JSON.stringify(placed.map((entry, position) => ({ ...entry, position })))}::jsonb) as proposed(id uuid,chapter uuid,position int)
      where target.list_id=${listId}::uuid and target.id=proposed.id and (target.position,target.chapter) is distinct from (proposed.position,proposed.chapter)`);
    await tx.update(lists).set({ chapters, updatedAt: new Date() }).where(eq(lists.id, listId));
    if (moved) await enqueueTraktListChangeInTransaction(tx, userId, listId);
  });
}
