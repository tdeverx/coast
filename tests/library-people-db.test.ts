import { afterAll, beforeAll, expect, test } from 'bun:test';
import { libraryPeople } from '../src/lib/catalogue/library-people.server';
import { titlePeople } from '../src/lib/catalogue/details.server';
import { localPeople } from '../src/lib/catalogue/screen-credits.server';
import { closeDb, getDb } from '../src/lib/server/db';
import { sql } from 'drizzle-orm';
import * as s from '../src/lib/server/db/schema';

const on = process.env.COAST_DB_TEST === '1', run = on ? test : test.skip;
const me = crypto.randomUUID(), other = crypto.randomUUID(), instance = crypto.randomUUID(), connection = crypto.randomUUID();
const who = (id: number, name: string, more: object = {}) => ({ id, name, character: '', ...more }), did = (id: number, name: string, role: string) => ({ id: String(id), name, role });
async function add(kind: 'movie' | 'show', title: string, cast: object[], credits: object[], { here = true, seen, features }: { here?: boolean; seen?: string; features?: object } = {}) {
  const id = crypto.randomUUID(), db = getDb();
  await db.insert(s.media).values({ id, kind, title });
  await db.insert(s.metadataSnapshots).values({ mediaId: id, provider: 'tmdb', raw: { cast, facts: { credits } } } as never);
  if (features) await db.execute(sql`insert into work_features(work_id, provider, features) values (${id}, 'tmdb', ${JSON.stringify(features)}::text::jsonb)`);
  if (seen) await db.insert(s.trackingState).values({ userId: me, mediaId: id, watched: true, playCount: 1, lastWatchedAt: new Date(seen) });
  if (!here) return id;
  const [item] = await db.insert(s.providerItems).values({ instanceId: instance, mediaId: id, externalId: id, kind }).returning({ id: s.providerItems.id });
  await db.insert(s.availability).values({ userId: me, connectionId: connection, providerItemId: item!.id, mediaId: id });
  return id;
}
let storm = '';
beforeAll(async () => {
  if (!on) return;
  const db = getDb();
  await db.insert(s.users).values([me, other].map((id, i) => ({ id, username: `crowd-${i}-${id}` })));
  await db.insert(s.providerInstances).values({ id: instance, provider: 'jellyfin', name: 'Home', baseUrl: 'http://home', credentials: 'x' });
  await db.insert(s.providerConnections).values({ id: connection, userId: me, instanceId: instance, externalUserId: 'x', status: 'connected' });
  storm = await add('movie', 'Glass Storm', [who(11, 'Ann Vale'), who(12, 'Émile Roux')], [did(13, 'Cy Dune', 'Director'), did(11, 'Ann Vale', 'Producer'), did(13, 'Cy Dune', 'Writer'), did(14, '50 Cents', 'Original Music Composer')], { seen: '2026-11-30T23:30:00Z' });
  await add('movie', 'Low Sun', [who(12, 'Émile Roux')], [did(13, 'Cy Dune', 'Writer')], { seen: '2026-03-04T20:00:00Z', features: { cast: [{ id: 'tmdb:15', name: 'The Rock' }] } });
  await add('show', 'Harbour', [who(12, 'Émile Roux')], []);
  await add('movie', 'Elsewhere', [who(12, 'Émile Roux'), who(16, 'Nobody Here')], [], { here: false });
});
afterAll(async () => { if (on) await closeDb(); });
const ask = async (query = '', by = me) => { const { groups, people } = await libraryPeople(by, new URLSearchParams(query)); return [groups.map(({ key, many }) => `${key} ${many}`), people.map(({ name }) => name)]; };

run('everyone in what can be played, by how many of it they are in', async () => {
  expect(await ask()).toEqual([['3 1', '2 1', '1 3'], ['Émile Roux', 'Cy Dune', '50 Cents', 'Ann Vale', 'The Rock']]);
  expect(await ask('who=cast&of=movie')).toEqual([['2 1', '1 2'], ['Émile Roux', 'Ann Vale', 'The Rock']]);
  // Someone who played in it and made it is one of both.
  expect(await ask('who=crew')).toEqual([['2 1', '1 2'], ['Cy Dune', '50 Cents', 'Ann Vale']]);
  expect(await ask('from=3')).toEqual([['3 1', '2 1', '1 3'], ['Ann Vale', 'The Rock']]);
  expect(await ask('', other)).toEqual([[], []]);
});
run('from A to Z, and by the month they were last seen in where someone lives', async () => {
  expect(await ask('order=title')).toEqual([['A 1', 'C 1', 'E 1', 'T 1', '# 1'], ['Ann Vale', 'Cy Dune', 'Émile Roux', 'The Rock', '50 Cents']]);
  expect(await ask('order=last')).toEqual([['2026-11 4', '2026-03 1'], ['50 Cents', 'Ann Vale', 'Cy Dune', 'Émile Roux', 'The Rock']]);
  expect((await ask('order=last&zone=Europe/Amsterdam'))[0]).toEqual(['2026-12 4', '2026-03 1']);
  expect((await ask('order=last&of=show'))[0]).toEqual([' 1']);
  for (const query of ['order=x', 'who=me', 'from=-1']) expect(ask(query)).rejects.toThrow();
});
run('a search still only finds who played in it, directed it or created it', async () => {
  const found = async (text: string) => (await localPeople(me, { text, limit: 5 })).map(({ name }) => name);
  expect([await found('50 cents'), await found('cy'), await found('ann')]).toEqual([[], ['Cy Dune'], ['Ann Vale']]);
});
run('without TMDB one title has whoever was saved with it, each of them once', async () => {
  const { cast, crew } = await titlePeople(me, storm, new AbortController().signal);
  expect(cast.map(({ name }) => name)).toEqual(['Ann Vale', 'Émile Roux']);
  expect(crew.map(({ id, name, character }) => [id, name, character])).toEqual([[13, 'Cy Dune', 'Director / Writer'], [11, 'Ann Vale', 'Producer'], [14, '50 Cents', 'Original Music Composer']]);
});
