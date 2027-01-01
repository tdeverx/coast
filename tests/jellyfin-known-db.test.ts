// A scan reads only what Jellyfin saved again since in full, and a file that moves to another title is asked about right away.
import { expect, test } from 'bun:test';
import { and, eq } from 'drizzle-orm';
import { getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { JellyfinAdapter } from '../src/lib/providers/jellyfin/adapter.server';
import { scanJellyfinLibrary, syncJellyfinChanges, syncJellyfinUser } from '../src/lib/sync/jellyfin.server';
import { seedTmdbCatalogue } from './support/tmdb-catalogue';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip, key = () => crypto.randomUUID().replaceAll('-', '');
async function world(size: number) {
  const db = getDb(), name = key().slice(0, 8), identity = key(), folder = key(), external = key();
  const titles = Array.from({ length: size }, (_, n) => ({ id: crypto.randomUUID(), kind: 'movie' as const, title: `Known ${name} ${n}` }));
  await db.insert(s.media).values(titles); await db.insert(s.movies).values(titles.map(({ id }) => ({ mediaId: id })));
  const ids = new Map((await seedTmdbCatalogue(titles)).map(item => [item.id, item.tmdbId]));
  const remote = titles.map(({ id, title }) => ({ Id: key(), Etag: 'one', Type: 'Movie', Name: title, Overview: 'First words', LocationType: 'FileSystem', ProviderIds: { Tmdb: ids.get(id)! } as Record<string, string>, UserData: { Played: false, IsFavorite: false, PlayCount: 0, PlaybackPositionTicks: 0 },
    MediaSources: [{ Id: key(), Container: 'mkv', MediaStreams: [{ Index: 0, Type: 'Video', Codec: 'h264', Width: 1920 }] }] as { Id: string; Container: string; MediaStreams: Record<string, unknown>[] }[] }));
  const asked: { fields: string; ids: number }[] = [];
  const adapter = new JellyfinAdapter(async path => {
    const url = new URL(path, 'https://f.invalid'), q = url.searchParams;
    if (url.pathname === '/System/Info/Public') return { Id: identity, ServerName: 'F', ProductName: 'Jellyfin Server', Version: '12.4.0' };
    if (url.pathname === '/Users/Me') return { Id: external, ServerId: identity, Policy: { IsDisabled: false, EnableMediaPlayback: true, EnableRemoteAccess: true, EnableAllDevices: true, EnableAllFolders: true, EnabledFolders: [], BlockedMediaFolders: [], BlockedTags: [], AllowedTags: [], BlockUnratedItems: [], AccessSchedules: [] } };
    if (url.pathname === '/UserViews/GroupingOptions') return [{ Id: folder, Name: 'Movies' }];
    if (!q.get('includeItemTypes')?.includes('Movie')) return { Items: [], TotalRecordCount: 0, StartIndex: 0 };
    const wanted = q.get('ids')?.split(','), fields = q.get('fields')!, found = wanted ? remote.filter(item => wanted.includes(item.Id)) : remote;
    asked.push({ fields, ids: wanted?.length ?? 0 });
    return { Items: found.map(({ Overview, MediaSources, ...item }) => ({ ...item, ...(fields.includes('Overview') && { Overview }), ...(fields.includes('MediaSources') && { MediaSources }) })), TotalRecordCount: found.length, StartIndex: 0 };
  }, 'known', 'unused');
  const [user] = await db.insert(s.users).values({ username: `known-${name}`, role: 'admin' }).returning();
  const [instance] = await db.insert(s.providerInstances).values({ provider: 'jellyfin', name, baseUrl: `https://${name}.invalid`, serverIdentity: identity, settings: {} }).returning();
  const [connection] = await db.insert(s.providerConnections).values({ userId: user!.id, instanceId: instance!.id, externalUserId: external, status: 'connected', credentials: 'unused', settings: { importPlayback: true } }).returning();
  const context = async () => ({ adapter, connection: (await db.select().from(s.providerConnections).where(eq(s.providerConnections.id, connection!.id)))[0]!, instance: (await db.select().from(s.providerInstances).where(eq(s.providerInstances.id, instance!.id)))[0]! });
  const library = async () => { asked.length = 0; await scanJellyfinLibrary(user!.id, connection!.id, true, undefined, await context()); return [...asked]; };
  const history = async () => { asked.length = 0; await syncJellyfinUser(user!.id, connection!.id, undefined, await context()); return [...asked]; };
  const access = (n: number) => db.select({ state: s.availability.state, mediaId: s.availability.mediaId, sourceId: s.availability.sourceId, source: s.availability.source, width: s.availability.width }).from(s.availability)
    .innerJoin(s.providerItems, eq(s.providerItems.id, s.availability.providerItemId)).where(and(eq(s.availability.connectionId, connection!.id), eq(s.providerItems.externalId, remote[n]!.Id)));
  const filed = async (n: number) => (await db.select().from(s.providerItems).where(and(eq(s.providerItems.instanceId, instance!.id), eq(s.providerItems.externalId, remote[n]!.Id))))[0]!;
  return { db, titles, ids, remote, user: user!, instance: instance!, connection: connection!, context, library, history, access, filed };
}

run('a library scan reads only what was saved again since in full, and writes nothing for the rest', async () => {
  const w = await world(4);
  expect((await w.library()).every(({ fields }) => fields.includes('Overview'))).toBe(true);
  const before = await w.filed(1);
  const again = await w.library();
  expect(again).toHaveLength(1); expect(again[0]!.fields).not.toContain('Overview');
  expect((await w.filed(1)).lastSeenAt).toEqual(before.lastSeenAt);
  Object.assign(w.remote[2]!, { Etag: 'two', Overview: 'Other words' });
  const changed = await w.library();
  expect(changed.map(({ ids }) => ids)).toEqual([0, 1]);
  expect((await w.filed(2)).snapshot).toMatchObject({ overview: 'Other words', libraryVersion: 'two' });
  expect((await w.filed(1)).snapshot).toMatchObject({ overview: 'First words' });
  // After a week everything is read again, for what Jellyfin changed without saying so.
  await w.db.update(s.syncCheckpoints).set({ completedAt: new Date(Date.now() - 8 * 86_400_000) }).where(and(eq(s.syncCheckpoints.connectionId, w.connection.id), eq(s.syncCheckpoints.kind, 'jellyfin-library-everything')));
  expect((await w.library()).every(({ fields }) => fields.includes('Overview'))).toBe(true);
});

run('a history scan keeps files it knows, and still sees what was watched, changed, gone and back', async () => {
  const w = await world(4);
  await w.library(); await w.history();
  const before = await w.access(0);
  w.remote[0]!.UserData = { ...w.remote[0]!.UserData, Played: true, PlayCount: 1 };
  const again = await w.history();
  expect(again.every(({ fields, ids }) => !fields.includes('MediaSources') && !ids)).toBe(true);
  const [now] = await w.access(0);
  expect(now).toMatchObject({ state: 'available', sourceId: before[0]!.sourceId, width: 1920, source: { Container: 'mkv', MediaStreams: [{ Codec: 'h264' }], coastUserData: { played: true } } });
  expect((await w.db.select().from(s.trackingState).where(and(eq(s.trackingState.userId, w.user.id), eq(s.trackingState.mediaId, w.titles[0]!.id))))[0]?.watched).toBe(true);
  // Another file in its place.
  const old = w.remote[1]!.MediaSources[0]!.Id;
  Object.assign(w.remote[1]!, { Etag: 'two', MediaSources: [{ Id: key(), Container: 'mkv', MediaStreams: [{ Index: 0, Type: 'Video', Codec: 'hevc', Width: 3840 }] }] });
  expect((await w.history()).map(({ ids }) => ids)).toEqual([0, 1]);
  expect((await w.access(1)).map(({ sourceId, state, width }) => [sourceId === old, state, width]).sort()).toEqual([[false, 'available', 3840], [true, 'unavailable', 1920]]);
  // Gone, then back just as it was.
  const [gone] = w.remote.splice(3, 1);
  await w.history(); w.remote.push(gone!);
  expect((await w.access(3)).map(({ state }) => state)).toEqual(['unavailable']);
  await w.history();
  expect((await w.access(3)).map(({ state }) => state)).toEqual(['available']);
});

run('a file that moves to another title is asked about again at once, for everyone who had it', async () => {
  const w = await world(3);
  await w.library(); await w.history();
  const [other] = await w.db.insert(s.media).values({ kind: 'movie', title: 'Where it belongs' }).returning(); await w.db.insert(s.movies).values({ mediaId: other!.id });
  const [found] = await seedTmdbCatalogue([{ id: other!.id, kind: 'movie', title: 'Where it belongs' }]);
  Object.assign(w.remote[0]!, { Etag: 'two', ProviderIds: { Tmdb: found!.tmdbId } });
  await w.library();
  expect((await w.access(0)).map(({ state }) => state)).toEqual(['unavailable']);
  const jobs = await w.db.select().from(s.outboxActions).where(and(eq(s.outboxActions.connectionId, w.connection.id), eq(s.outboxActions.kind, 'jellyfin.delta')));
  expect(jobs.map(({ payload, accountGeneration }) => ({ scope: payload.scope, video: payload.video, accountGeneration }))).toEqual([{ scope: 'user', video: [w.remote[0]!.Id], accountGeneration: w.connection.accountGeneration }]);
  await syncJellyfinChanges(w.user.id, w.connection.id, 'user', { video: [w.remote[0]!.Id], music: [] }, await w.context());
  expect(await w.access(0)).toMatchObject([{ state: 'available', mediaId: other!.id }]);
  expect((await w.access(0))[0]!.source).not.toHaveProperty('coastMoved');
  // Nothing is left to ask.
  await w.db.delete(s.outboxActions).where(eq(s.outboxActions.connectionId, w.connection.id));
  await w.library();
  expect(await w.db.select().from(s.outboxActions).where(and(eq(s.outboxActions.connectionId, w.connection.id), eq(s.outboxActions.kind, 'jellyfin.delta')))).toHaveLength(0);
});
