import { afterAll, beforeAll, expect, test } from 'bun:test';
import { closeDb, getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { getConfig } from '../src/lib/server/config';
import { readingRun } from '../src/lib/reading/pages.server';

const on = process.env.COAST_DB_TEST === '1', run = on ? test : test.skip;
const me = crypto.randomUUID(), instance = crypto.randomUUID(), connection = crypto.randomUUID();
async function work(kind: 'book' | 'comic', title: string, more: Partial<typeof s.readingWorks.$inferInsert> = {}, has = true) {
  const id = crypto.randomUUID(), db = getDb();
  await db.insert(s.works).values({ id, category: kind, kind });
  await db.insert(s.readingWorks).values({ id, kind, title, provider: kind === 'comic' ? 'comic-vine' : 'openlibrary', externalId: id, sourceUrl: 'https://example.com', ...more });
  if (has) {
    const [item] = await db.insert(s.providerItems).values({ instanceId: instance, mediaId: id, externalId: id, kind }).returning({ id: s.providerItems.id });
    await db.insert(s.availability).values({ userId: me, connectionId: connection, providerItemId: item!.id, mediaId: id });
  }
  return id;
}
const issues: string[] = [];
let first: string, second: string, alone: string;
beforeAll(async () => {
  if (!on) return;
  const db = getDb(), value = { ...await getConfig(), experimentalBooks: true, experimentalComics: true };
  await db.insert(s.systemSettings).values({ key: 'coast', value }).onConflictDoUpdate({ target: s.systemSettings.key, set: { value } });
  await db.insert(s.users).values({ id: me, username: `reading-${me}` });
  await db.insert(s.providerInstances).values({ id: instance, provider: 'jellyfin', name: 'Home', baseUrl: 'http://home', credentials: 'x' });
  await db.insert(s.providerConnections).values({ id: connection, userId: me, instanceId: instance, externalUserId: 'x', status: 'connected' });
  const [group] = await db.insert(s.readingGroups).values({ provider: 'comic-vine', externalId: '4050-1', kind: 'comic', title: 'Tidewatch' }).returning();
  for (const n of [10, 2, 1]) {
    const id = await work('comic', `Tidewatch #${n}`, { seriesTitle: 'Tidewatch', issueNumber: String(n), subjects: ['Sea'] }, n !== 10);
    await db.insert(s.readingGroupMembers).values({ groupId: group!.id, workId: id, position: String(n) }); issues.push(id);
  }
  first = await work('book', 'First', { seriesTitle: 'The Room', issueNumber: '1', authors: ['Nell "N" Arden'], subjects: ['Sea'] });
  second = await work('book', 'Second', { seriesTitle: 'The Room', issueNumber: '2', authors: ['Nell "N" Arden'] });
  await work('book', 'Same name', { seriesTitle: 'The Room', issueNumber: '3', authors: ['Someone Else'] });
  alone = await work('book', 'Alone', { authors: ['Nell "N" Arden'] });
  await work('book', 'Elsewhere', { authors: ['Nell "N" Arden'] }, false);
});
afterAll(async () => { if (on) await closeDb(); });

run('An issue has its whole series in order, with those someone does not have', async () => {
  const { run } = await readingRun(me, issues[1]!);
  expect(run?.name).toBe('Tidewatch');
  expect(run?.issues.map(({ number, card }) => [number, card.available])).toEqual([['1', true], ['2', true], ['10', false]]);
});
run('A book has the others of its series by the same writer, and then what is like it', async () => {
  const { run, more } = await readingRun(me, first);
  expect(run?.issues.map(({ id }) => id)).toEqual([first, second]);
  expect(more.map(({ title }) => title)).toEqual(['Alone']);
  expect((await readingRun(me, alone)).run).toBeUndefined();
});
