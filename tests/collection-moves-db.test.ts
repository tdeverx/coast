import { expect, spyOn, test } from 'bun:test';
import { inArray } from 'drizzle-orm';
import { getDb, getSql } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { importTmdb, refreshMedia } from '../src/lib/catalogue/service.server';
import { TmdbAdapter } from '../src/lib/providers/tmdb/adapter.server';
import * as tmdb from '../src/lib/providers/tmdb/connection.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const FIRST = 98125001, SECOND = 98125002, OLD = 98125101, NEW = 98125102;

run('a movie leaves its old collection once TMDB names another, and nothing else of it changes', async () => {
  const db = getDb(), sql = getSql();
  const lists: Record<number, number[]> = { [OLD]: [FIRST, SECOND], [NEW]: [] };
  const holds = (id: number) => [NEW, OLD].find(one => lists[one].includes(id));
  const movie = (id: number) => ({ id, title: `Movie ${id}`, release_date: `2020-01-0${id - 98125000}` });
  const fake = spyOn(tmdb, 'getTmdb').mockResolvedValue(new TmdbAdapter(async path => {
    const [, kind, id] = /^\/3\/(movie|collection)\/(\d+)\?/.exec(path)!;
    const which = Number(id);
    if (kind === 'collection') return { id: which, name: 'Same name', parts: lists[which].map(movie) };
    const within = holds(which);
    return { ...movie(which), runtime: 90, belongs_to_collection: within ? { id: within, name: 'Same name' } : null };
  }, 'en-US', 'GB', crypto.randomUUID()));
  const ids: string[] = [];
  const parents = async (child: string) => (await sql<{ external: string }[]>`select x.external_id as external
    from media_relationships r join external_ids x on x.media_id=r.parent_id where r.child_id=${child} and r.kind='collection'
    order by 1`).map(row => row.external);
  const find = async (external: number) => (await sql<{ id: string }[]>`select media_id as id from external_ids
    where provider='tmdb' and media_kind='collection' and external_id=${String(external)}`)[0]!.id;
  try {
    const first = await importTmdb('movie', String(FIRST), { includeRecommendations: false });
    const second = await importTmdb('movie', String(SECOND), { includeRecommendations: false });
    // A grouping that isn't TMDB's stays whatever TMDB says.
    const [own] = await db.insert(s.media).values({ kind: 'collection', title: 'Ours' }).returning();
    await db.insert(s.mediaRelationships).values([
      { parentId: own!.id, childId: first.id, kind: 'collection' }, { parentId: first.id, childId: second.id, kind: 'related' }]);
    ids.push(first.id, second.id, own!.id, await find(OLD));
    expect([await parents(first.id), await parents(second.id)]).toEqual([[String(OLD)], [String(OLD)]]);

    lists[NEW] = [FIRST, SECOND]; lists[OLD] = [];
    // The movie's own details move it, and only it.
    await refreshMedia(first.id);
    ids.push(await find(NEW));
    expect([await parents(first.id), await parents(second.id)]).toEqual([[String(NEW)], [String(OLD)]]);
    // The new collection's page moves the rest of its movies.
    await refreshMedia(await find(NEW));
    expect([await parents(first.id), await parents(second.id)]).toEqual([[String(NEW)], [String(NEW)]]);
    const kept = await sql`select 1 from media_relationships where parent_id=${own!.id} and child_id=${first.id}
      union all select 1 from media_relationships where parent_id=${first.id} and child_id=${second.id} and kind='related'`;
    expect(kept.length).toBe(2);
  } finally {
    fake.mockRestore();
    await db.delete(s.media).where(inArray(s.media.id, ids));
  }
});
