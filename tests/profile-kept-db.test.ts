import { afterAll, beforeAll, expect, test } from 'bun:test';
import { updateUserSettings } from '../src/lib/server/auth';
import type { SessionUser } from '../src/lib/server/auth';
import { closeDb, getDb, getSql } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { getConfig } from '../src/lib/server/config';
import { keptUp } from '../src/lib/profile/kept.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const me = crypto.randomUUID(), friend = crypto.randomUUID(), other = crypto.randomUUID(), stranger = crypto.randomUUID();
const kept = async (owner = me, viewer = owner) => (await keptUp(owner, viewer, new AbortController().signal)).kept;
const of = async (kind: string, owner = me, viewer = owner) => (await kept(owner, viewer)).find((one) => one.kind === kind);
async function movie(title: string, directors: string[] = [], backdrop = true) {
  const id = crypto.randomUUID();
  await getDb().insert(s.media).values({ id, kind: 'movie', title, ...(backdrop && { backdrop: `/art/${title}.jpg` }) } as typeof s.media.$inferInsert);
  const credits = directors.map((name) => ({ id: name, name, role: 'Director' })).concat({ id: '99', name: 'Someone', role: 'Writer' });
  await getSql()`insert into metadata_snapshots(media_id,provider,raw) values(${id},'tmdb',${JSON.stringify({ facts: { credits } })}::text::jsonb)`;
  return id;
}
async function watch(userId: string, mediaId: string, at: string, known = true) {
  await getDb().insert(s.trackingEvents).values({ userId, mediaId, action: 'watch', source: 'coast', rewatch: true, applied: true, occurredAt: new Date(at), occurredAtKnown: known, idempotencyKey: crypto.randomUUID() } as unknown as typeof s.trackingEvents.$inferInsert);
}
const night = (from: string, away: number, clock = '21:00') => `${new Date(Date.parse(from) + away * 86400000).toISOString().slice(0, 10)}T${clock}:00Z`;

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getDb(), value = { ...await getConfig(), experimentalParties: true };
  await db.insert(s.systemSettings).values({ key: 'coast', value }).onConflictDoUpdate({ target: s.systemSettings.key, set: { value } });
  await db.insert(s.users).values([me, friend, other, stranger].map((id, i) => ({ id, username: `kept-${i}-${id}` })));
  for (const [a, b] of [[me, friend], [me, other]]) { const [userA, userB] = [a!, b!].sort(); await db.insert(s.friendships).values({ userA: userA!, userB: userB!, requestedBy: me, state: 'accepted' }); }
});
afterAll(async () => { if (process.env.COAST_DB_TEST === '1') await closeDb(); });

run('nothing to keep up is an empty answer, and three nights are not enough', async () => {
  const film = await movie('Three');
  expect(await kept()).toEqual([]);
  for (const i of [0, 1, 2]) await watch(me, film, night('2024-03-04', i));
  expect(await kept()).toEqual([]);
});
run('nights are those of where someone lives, after midnight still the evening before, and the longest run stays', async () => {
  const user = { id: me, settings: {}, role: 'user' } as unknown as SessionUser, film = await movie('Late');
  // Seen from Los Angeles: five evenings at half past eight, one of them at one in the night. In UTC they are the days after.
  for (const [i, clock] of ['04:30', '04:30', '09:00', '04:30', '04:30'].entries()) await watch(me, film, night('2024-05-07', i, clock));
  await watch(me, film, night('2024-05-20', 0)); await watch(me, film, '2024-05-12T04:30:00Z', false);
  await updateUserSettings(user, { timeZone: 'America/Los_Angeles' });
  expect(await of('nights')).toMatchObject({ many: 5, last: '2024-05-10', art: { id: film } });
  expect(updateUserSettings(user, { timeZone: 'Nowhere/At_all' })).rejects.toThrow();
  await updateUserSettings(user, { timeZone: 'UTC' });
});
run('Fridays count movies only, a week apart', async () => {
  const film = await movie('Friday');
  for (const i of [0, 1, 2, 3]) await watch(me, film, night('2024-08-02', i * 7));
  await watch(me, film, night('2024-09-06', 0));
  expect(await of('fridays')).toMatchObject({ many: 4, last: '2024-08-23', art: { id: film } });
});
run('a director is new this year when nothing of theirs was seen before it', async () => {
  // The year turns when the night does, at four, so on New Year's morning it is still the old one.
  const now = new Date(), today = now.toISOString(), year = new Date(now.getTime() - 4 * 3600000).getUTCFullYear();
  await watch(me, await movie('Old', ['1']), `${year - 1}-06-01T20:00:00Z`); await watch(me, await movie('Undated', ['2']), today, false);
  for (const name of ['1', '2', '3', '4', '5']) await watch(me, await movie(`New ${name}`, [name]), today);
  expect(await of('directors')).toBeUndefined();
  await watch(me, await movie('New 6', ['6', '3']), today);
  expect(await of('directors')).toMatchObject({ many: 4 });
});
run('weeks with a friend are named only to those who may see that friend', async () => {
  const film = await movie('Together'), sql = getSql();
  for (const i of [0, 1, 2, 3]) {
    const room = crypto.randomUUID();
    for (const id of [me, friend, ...(i < 2 ? [other] : [])]) await sql`insert into party_nights(room_id,user_id,media_id,started_at) values(${room},${id},${film},${night('2024-10-02', i * 7 + (i % 2))})`;
  }
  const mine = await of('weeks');
  expect(mine).toMatchObject({ many: 4, last: '2024-10-24', art: { id: film } });
  expect(mine!.friend!.username).toStartWith('kept-1-');
  // Another friend of mine is no friend of theirs.
  const seen = await of('weeks', me, other);
  expect(seen!.many).toBe(4); expect(seen!.friend).toBeUndefined();
});
run('someone who may not see what was watched gets nothing', async () => {
  expect(kept(me, stranger)).rejects.toThrow('private');
  for (const section of ['activity', 'insights']) {
    await getSql()`update users set settings=jsonb_set(settings,'{social}',${JSON.stringify({ sections: { [section]: 'private' } })}::text::jsonb) where id=${me}`;
    expect(kept(me, friend)).rejects.toThrow('private');
    expect((await kept()).length).toBeGreaterThan(0);
  }
});
