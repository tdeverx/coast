import { afterAll, expect, test } from 'bun:test';
import { eq, inArray } from 'drizzle-orm';
import { closeDb, getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { getConfig } from '../src/lib/server/config';
import { configureInstance } from '../src/lib/providers/instances.server';
import { saveConnection } from '../src/lib/providers/connections.server';
import { syncSteamAppInfo } from '../src/lib/providers/steam/sync.server';
import type { SteamAppMetadata } from '../src/lib/providers/steam/pics.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
afterAll(async () => { if (process.env.COAST_DB_TEST === '1') await closeDb(); });

run('playtest batches reuse fresh public parent evidence without refreshing its age or granting ownership', async () => {
  const db = getDb(), tag = crypto.randomUUID(), parentAppId = '910000001';
  const [user] = await db.insert(s.users).values({ username: `pics-cost-${tag}`, role: 'admin' }).returning();
  const config = await getConfig();
  await db.insert(s.systemSettings).values({ key: 'coast', value: { ...config, experimentalGaming: true } })
    .onConflictDoUpdate({ target: s.systemSettings.key, set: { value: { ...config, experimentalGaming: true } } });
  const instance = await configureInstance(user.id, { provider: 'steam', name: tag,
    apiKey: '0123456789abcdef0123456789abcdef' });
  const saved = await saveConnection(user.id, instance.id, '76561198000000001', 'Fixture', {});
  const [connection] = await db.select().from(s.providerConnections).where(eq(s.providerConnections.id, saved.id));
  const children = await db.insert(s.games).values(Array.from({ length: 51 }, (_, index) => ({ title: `Playtest ${index}` }))).returning();
  const appIds = children.map((_, index) => String(910000100 + index));
  await db.insert(s.gameExternalIds).values(children.map((game, index) => ({ gameId: game.id, provider: 'steam', externalId: appIds[index] })));
  const observedAt = new Date(Date.now() - 60_000);
  await db.insert(s.steamAppInfo).values({ appId: parentAppId, name: 'Parent', type: 'Game', parentAppId: null, observedAt });
  const reads: string[][] = [];
  const reader = async (ids: string[]): Promise<SteamAppMetadata[]> => {
    reads.push(ids);
    return ids.map(appId => ({ appId, name: appId === parentAppId ? 'Parent' : `Playtest ${appId}`,
      type: appId === parentAppId ? 'Game' : 'Beta', parentAppId: appId === parentAppId ? null : parentAppId }));
  };
  const action = { id: crypto.randomUUID(), userId: user.id, connectionId: connection.id,
    accountGeneration: connection.accountGeneration, kind: 'steam.appinfo', payload: {}, attempts: 0, correlationId: tag };
  const result = await syncSteamAppInfo(action, reader);
  console.log('STEAM_PARENT_COST ' + JSON.stringify({ batches: reads.length, parentIds: reads.flat().filter(id => id === parentAppId).length }));
  expect(result).toMatchObject({ checked: 51, linked: 51, review: 0 });
  expect(await db.select().from(s.gameVariants).where(inArray(s.gameVariants.gameId, children.map(child => child.id)))).toHaveLength(51);
  expect(await db.select().from(s.gameAccountState)).toEqual([]);
  expect(await db.select().from(s.availability)).toEqual([]);
  const [parent] = await db.select().from(s.steamAppInfo).where(eq(s.steamAppInfo.appId, parentAppId));
  expect(reads).toHaveLength(2);
  expect(reads.flat()).not.toContain(parentAppId);
  expect(parent).toMatchObject({ name: 'Parent', observedAt });
  // Expired evidence is refreshed, but a parent returned in that same batch
  // must not trigger another network read or a duplicate cache publication.
  const expired = new Date(Date.now() - 8 * 86400000);
  await db.update(s.steamAppInfo).set({ observedAt: expired })
    .where(inArray(s.steamAppInfo.appId, [parentAppId, appIds[0]]));
  reads.length = 0;
  expect((await syncSteamAppInfo(action, reader)).checked).toBe(2);
  expect(reads).toEqual([[parentAppId, appIds[0]]]);
  const [refreshed] = await db.select().from(s.steamAppInfo).where(eq(s.steamAppInfo.appId, parentAppId));
  expect(refreshed.observedAt.getTime()).toBeGreaterThan(expired.getTime());
  expect(await db.select().from(s.gameAccountState)).toEqual([]);
});
