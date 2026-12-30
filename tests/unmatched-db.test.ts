// What came in without a match, for whoever may look at the services.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import type { SessionUser } from '../src/lib/server/auth';
import { getSql } from '../src/lib/server/db';
import { unmatched } from '../src/lib/server/unmatched.server';

const on = process.env.COAST_DB_TEST === '1', run = on ? test : test.skip;
const sql = on ? getSql() : (undefined as never as ReturnType<typeof getSql>), tag = `u${Date.now().toString(36)}`;
const as = (role: 'admin' | 'user'): SessionUser => ({ id: crypto.randomUUID(), username: `${tag}-${role}`, email: null, role, settings: {}, owner: role === 'admin' });
const page = (number = 1) => unmatched(as('admin'), new URL(`http://coast.test/?page=${number}`));

beforeAll(async () => {
  if (!on) return;
  const service = async (provider: string) => (await sql<{ id: string }[]>`insert into provider_instances(provider, name, base_url, credentials, settings) values(${provider}, ${`${tag}-${provider}`}, 'https://fixture.invalid', 'x', '{}'::jsonb) returning id`)[0]!.id;
  const [jellyfin, trakt] = [await service('jellyfin'), await service('trakt')];
  await sql`insert into jellyfin_catalogue_issues(instance_id, external_id, title, kind, show_title, season_number, episode_number, reason, updated_at) select ${jellyfin}, 'e' || n, 'Part ' || n, 'episode', 'Tidewater', 1, n, 'missing-tmdb-episode', now() - n * interval '1 minute' from generate_series(1, 60) n`;
  await sql`insert into trakt_catalogue_issues(instance_id, external_id, title, kind, reason, updated_at) values(${trakt}, 't1', 'Low Sun', 'movie', 'no-verified-match', now())`;
});
afterAll(async () => { if (on) await sql`delete from provider_instances where name like ${`${tag}%`}`; });

run('both services together, the newest first, fifty at a time', async () => {
  const first = await page();
  expect([first.items.length, first.total, first.more]).toEqual([50, 61, true]);
  expect(first.items[0]).toMatchObject({ from: 'trakt', title: 'Low Sun', showTitle: null, season: null, server: `${tag}-trakt` });
  expect(first.items[1]).toMatchObject({ from: 'jellyfin', showTitle: 'Tidewater', season: 1, episode: 1 });
  const second = await page(2);
  expect([second.items.length, second.more]).toEqual([11, false]);
  expect(new Set([...first.items, ...second.items].map(({ externalId }) => externalId)).size).toBe(61);
});
run('only for an admin who gets to the services', async () => {
  await expect(unmatched(as('user'), new URL('http://coast.test/'))).rejects.toThrow();
  await expect(unmatched(null, new URL('http://coast.test/'))).rejects.toThrow();
});
