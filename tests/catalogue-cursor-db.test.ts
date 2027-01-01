import { afterAll, beforeAll, expect, spyOn, test } from 'bun:test';
import { getSql } from '../src/lib/server/db';
import { TraktAdapter } from '../src/lib/providers/trakt/adapter.server';
import * as traktConnection from '../src/lib/providers/trakt/connection.server';
import type { OutboxAction } from '../src/lib/server/queue';
import { persistMissingTmdb, scanTraktCatalogue, scanUserCatalogue } from '../src/lib/catalogue/maintenance.server';
import { JobYield, jobExecution, jobCheckpoint, readJobCheckpoint, saveJobCheckpoint } from '../src/lib/server/queue/execution';
import { mockCatalogueMovieLookup } from './support/tmdb-catalogue';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const user = crypto.randomUUID(), action = crypto.randomUUID();
const base = 1600000000 + Math.floor(Math.random() * 1000000);
let tmdbLookup: ReturnType<typeof mockCatalogueMovieLookup> | undefined;
beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  tmdbLookup = mockCatalogueMovieLookup('Confirmed catalogue title');
  await getSql()`insert into users(id,username) values(${user},${`catalogue-cursor-${user}`})`;
  await getSql()`insert into outbox_actions(id,user_id,kind,state,attempts,payload) values(${action},${user},'catalogue.user-scan','running',1,'{"_jobPurpose":"scheduled"}'::jsonb)`;
});
afterAll(async () => {
  tmdbLookup?.mockRestore();
  if (process.env.COAST_DB_TEST !== '1') return;
  await getSql()`delete from works where id in (select media_id from external_ids where provider='tmdb' and external_id::text between ${String(base)} and ${String(base + 101)})`;
  await getSql()`delete from users where id=${user}`;
});

run('catalogue releases its lane with a durable cursor after committed metadata, then resumes without earlier pages', async () => {
  const paths: string[] = [];
  const adapter = new TraktAdapter(async path => {
    paths.push(path);
    if (path.includes('/sync/history?')) return path.includes('page=1&')
      ? Array.from({ length: 100 }, (_, index) => ({ movie: { title: 'Metadata reference', ids: { trakt: base + index, tmdb: base + index } } })) : [];
    if (path.includes('/sync/watchlist?')) return [{ movie: { title: 'Watchlist reference', ids: { trakt: base + 100, tmdb: base + 100 } } }];
    return [];
  }, 'client', 'token');
  let added = 0;
  const save: typeof persistMissingTmdb = async (...args) => {
    const created = await persistMissingTmdb(...args); if (created) added++; return created;
  };
  const committed = async (cursor: unknown) => {
    // A concurrent request promotion must survive task cursor updates.
    await getSql()`update outbox_actions set payload=payload||'{"_jobPurpose":"manual"}'::jsonb where id=${action}`;
    await saveJobCheckpoint({ task: 'user-catalogue', provider: 'trakt', cursor, added });
    await jobCheckpoint();
  };
  const execution = () => ({ id: action, attempts: 1, purpose: 'scheduled' as const, started: performance.now(), checkpoints: 0 });
  await expect(jobExecution.run(execution(), () => scanTraktCatalogue(adapter, save, { committed }))).rejects.toBeInstanceOf(JobYield);
  const [row] = await getSql()`select payload from outbox_actions where id=${action}`;
  expect(row.payload._jobPurpose).toBe('manual');
  expect(row.payload._checkpoint).toMatchObject({ task: 'user-catalogue', provider: 'trakt', added: 100, cursor: { stage: 4, page: 1, listIds: [] } });
  const [evidence] = await getSql()`select count(*)::int as metadata,(select count(*)::int from tracking_state where user_id=${user}) as personal from external_ids where provider='tmdb' and external_id::text between ${String(base)} and ${String(base + 100)}`;
  expect(evidence.metadata).toBe(100); expect(evidence.personal).toBe(0);
  const checkpoint = await jobExecution.run(execution(), readJobCheckpoint);
  const before = paths.length;
  await scanTraktCatalogue(adapter, save, { cursor: checkpoint!.cursor as NonNullable<Parameters<typeof scanTraktCatalogue>[2]>['cursor'] });
  expect(paths.slice(before).some(path => /history|playback|collection\/movies/.test(path))).toBe(false);
  expect(added).toBe(101);
});

run('looking for new titles skips an account where nothing changed on Trakt', async () => {
  const instance = crypto.randomUUID(), connection = crypto.randomUUID(), tmdb = crypto.randomUUID(), job = crypto.randomUUID();
  await getSql()`insert into provider_instances(id,provider,name,base_url,credentials) values
    (${instance},'trakt','Trakt','https://api.trakt.tv','x'),(${tmdb},'tmdb','TMDB','https://api.themoviedb.org','x')`;
  await getSql()`insert into provider_connections(id,user_id,instance_id) values(${connection},${user},${instance})`;
  await getSql()`insert into outbox_actions(id,user_id,connection_id,kind,state,attempts,payload) values(${job},${user},${connection},'catalogue.user-scan','running',1,'{}'::jsonb)`;
  const [{ generation }] = await getSql()`select account_generation as generation from provider_connections where id=${connection}`;
  let listed = '2027-01-01T00:00:00.000Z', paths: string[] = [];
  const at = (...keys: string[]) => Object.fromEntries(keys.map(key => [key, '2026-12-01T00:00:00.000Z']));
  const adapter = new TraktAdapter(async path => {
    paths.push(path);
    if (path.includes('last_activities')) return { all: listed,
      movies: at('watched_at', 'collected_at', 'rated_at', 'paused_at', 'watchlisted_at'),
      shows: at('rated_at', 'watchlisted_at'), seasons: at('rated_at', 'watchlisted_at'),
      episodes: at('watched_at', 'collected_at', 'rated_at', 'paused_at', 'watchlisted_at'),
      watchlist: { updated_at: listed }, lists: at('updated_at'), collaborations: at('updated_at') };
    return [];
  }, 'client', 'token');
  const trakt = spyOn(traktConnection, 'getTrakt').mockResolvedValue({ adapter, sync: undefined,
    connection: { id: connection, accountGeneration: generation, settings: {} } } as never);
  const scan = async (purpose: 'scheduled' | 'manual') => {
    paths = [];
    await getSql()`update outbox_actions set payload='{}'::jsonb where id=${job}`;
    for (let piece = 0; piece < 5; piece++) try {
      await jobExecution.run({ id: job, attempts: 1, purpose, started: performance.now(), checkpoints: 0 },
        () => scanUserCatalogue({ userId: user, connectionId: connection } as OutboxAction));
      break;
    } catch (error) { if (!(error instanceof JobYield)) throw error; }
    return paths.filter(path => !path.includes('last_activities')).length;
  };
  try {
    expect(await scan('scheduled')).toBeGreaterThan(5);
    expect(await scan('scheduled')).toBe(0);
    expect(await scan('manual')).toBeGreaterThan(5);
    listed = '2027-01-01T01:00:00.000Z';
    expect(await scan('scheduled')).toBeGreaterThan(5);
    expect(await scan('scheduled')).toBe(0);
    await getSql()`update sync_checkpoints set completed_at=now()-interval '8 days' where connection_id=${connection}`;
    expect(await scan('scheduled')).toBeGreaterThan(5);
  } finally {
    trakt.mockRestore();
    await getSql()`delete from provider_instances where id in (${instance},${tmdb})`;
  }
});
