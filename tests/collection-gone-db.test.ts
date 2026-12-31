import { expect, spyOn, test } from 'bun:test';
import { eq, inArray } from 'drizzle-orm';
import { getDb, getSql } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { importTmdb, refreshMedia } from '../src/lib/catalogue/service.server';
import { refreshSharedMetadata } from '../src/lib/catalogue/maintenance.server';
import { TmdbAdapter } from '../src/lib/providers/tmdb/adapter.server';
import { ProviderHttpError } from '../src/lib/server/security/provider-fetch';
import { mediaViews } from '../src/lib/server/queries/media';
import { workCardsById } from '../src/lib/collection/query.server';
import * as tmdb from '../src/lib/providers/tmdb/connection.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const FIRST = 98126001, SECOND = 98126002, SET = 98126101;

run('a collection goes once TMDB says it is gone, not when TMDB fails, and comes back with TMDB', async () => {
  const db = getDb(), sql = getSql();
  let within = true, answer: 'here' | 'gone' | 'down' | 'silent' = 'here';
  const movie = (id: number) => ({ id, title: `Movie ${id}`, release_date: `2020-01-0${id - 98126000}` });
  const fake = spyOn(tmdb, 'getTmdb').mockResolvedValue(new TmdbAdapter(async path => {
    const [, kind, id] = /^\/3\/(movie|collection)\/(\d+)\?/.exec(path)!;
    if (kind === 'collection') {
      if (answer === 'gone') throw new ProviderHttpError(404);
      if (answer === 'down') throw new ProviderHttpError(503);
      return { id: SET, name: '合集', parts: [FIRST, SECOND].map(movie) };
    }
    const base = { ...movie(Number(id)), runtime: 90 };
    if (answer === 'silent') return base;
    return { ...base, belongs_to_collection: within ? { id: SET, name: '合集' } : null };
  }, 'en-US', 'GB', crypto.randomUUID()));
  const [user] = await db.insert(s.users).values({ username: `gone-${crypto.randomUUID()}`, passwordHash: 'x', role: 'admin' }).returning();
  const ids: string[] = [];
  try {
    const first = await importTmdb('movie', String(FIRST), { includeRecommendations: false });
    const second = await importTmdb('movie', String(SECOND), { includeRecommendations: false });
    const [set] = await sql<{ id: string }[]>`select media_id as id from external_ids
      where provider='tmdb' and media_kind='collection' and external_id=${String(SET)}`;
    ids.push(first.id, second.id, set!.id);
    const state = async () => {
      const [{ hidden }] = await sql<{ hidden: boolean }[]>`select catalogue_excluded as hidden from media where id=${set!.id}`;
      const [{ links }] = await sql<{ links: number }[]>`select count(*)::int as links from media_relationships where parent_id=${set!.id}`;
      return { hidden, links };
    };
    const seen = async () => [(await mediaViews(user!.id, { ids: [set!.id] })).length, (await workCardsById(user!.id, user!.id, [set!.id])).size];
    await db.insert(s.metadataOverrides).values({ mediaId: set!.id, title: 'Renamed' });
    await db.insert(s.trackingState).values({ userId: user!.id, mediaId: set!.id, watchlist: true });
    expect(await state()).toEqual({ hidden: false, links: 2 });
    expect(await seen()).toEqual([1, 1]);

    // No clear answer changes nothing.
    answer = 'down';
    await expect(refreshMedia(set!.id)).rejects.toThrow('503');
    answer = 'silent';
    await refreshMedia(first.id);
    expect(await state()).toEqual({ hidden: false, links: 2 });

    // Each movie leaves by itself, and the last one takes the collection along.
    answer = 'here'; within = false;
    await refreshMedia(first.id);
    expect(await state()).toEqual({ hidden: false, links: 1 });
    await refreshMedia(second.id);
    expect(await state()).toEqual({ hidden: true, links: 0 });
    expect(await seen()).toEqual([0, 0]);

    // TMDB names it again: it is back, with what people did to it.
    within = true;
    await refreshMedia(first.id); await refreshMedia(second.id);
    expect(await state()).toEqual({ hidden: false, links: 2 });
    expect((await mediaViews(user!.id, { ids: [set!.id] }))[0]!.title).toBe('Renamed');

    // TMDB no longer knows the collection itself, renamed or not. The movies stay.
    answer = 'gone';
    await refreshMedia(set!.id);
    expect(await state()).toEqual({ hidden: true, links: 0 });
    expect(await seen()).toEqual([0, 0]);
    expect((await mediaViews(user!.id, { ids: [first.id, second.id] })).length).toBe(2);
    expect((await db.select().from(s.trackingState).where(eq(s.trackingState.mediaId, set!.id))).length).toBe(1);

    // The background refresh does not keep asking for it.
    const [instance] = await db.insert(s.providerInstances).values({ provider: 'tmdb', name: 'TMDB', baseUrl: 'https://api.themoviedb.org', credentials: 'x', enabled: true }).returning();
    const asked: string[] = [];
    await refreshSharedMetadata({ payload: { instanceId: instance!.id, force: true } } as never, (async (id: string) => { asked.push(id); }) as never);
    await db.delete(s.providerInstances).where(eq(s.providerInstances.id, instance!.id));
    expect(asked).toContain(first.id);
    expect(asked).not.toContain(set!.id);
  } finally {
    fake.mockRestore();
    if (ids.length) await db.delete(s.media).where(inArray(s.media.id, ids));
    await db.delete(s.users).where(eq(s.users.id, user!.id));
  }
});
