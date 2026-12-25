import { afterAll, beforeAll, beforeEach, expect, spyOn, test } from 'bun:test';
import { getDb, getSql } from '../src/lib/server/db';
import { enqueueAction, registerActionHandler, runQueueOnce } from '../src/lib/server/queue';
import { cancelAction, retryAction } from '../src/lib/server/queue/task-controls.server';
import { registerProviderActions } from '../src/lib/providers/actions.server';
import { saveConnection } from '../src/lib/providers/connections.server';
import { TraktAdapter } from '../src/lib/providers/trakt/adapter.server';
import { encryptCredential } from '../src/lib/server/security/credentials';
import * as transport from '../src/lib/server/security/provider-fetch';
import { inbox, markNotification, notify } from '../src/lib/server/notifications';
import { notificationInbox } from '../src/lib/server/notifications/inbox';
import { enqueuePlaybackActionsInTransaction } from '../src/lib/sync/changes.server';
import { executeLiveScrobbleToAdapter } from '../src/lib/sync/trakt-export.server';
import type { SessionUser } from '../src/lib/server/auth';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const { ProviderHttpError } = transport;
const admin = crypto.randomUUID(), member = crypto.randomUUID();
const jellyfin = crypto.randomUUID(), trakt = crypto.randomUUID();
const jellyfinAdmin = crypto.randomUUID(), jellyfinMember = crypto.randomUUID(), traktMember = crypto.randomUUID();
const movie = crypto.randomUUID(), other = crypto.randomUUID();
const jellyfinUser = 'a'.repeat(32), refused = 'refused-token', accepted = 'accepted-token';
const adminUser: SessionUser = { id: admin, username: 'failure-admin', email: null, role: 'admin', settings: {} };
const memberUser: SessionUser = { id: member, username: 'failure-member', email: null, role: 'user', settings: {} };
type Note = { id: string; user_id: string; source_key: string; title: string; body: string; dismissed_at: Date | null; read_at: Date | null };
const notes = (user?: string) => getSql()<Note[]>`select * from notifications
  where kind='external-action' and (${user ?? null}::uuid is null or user_id=${user ?? null}::uuid) order by created_at,id`;
const shown = async (user: SessionUser) => (await inbox(user)).filter(note => note.kind === 'external-action').map(note => note.title);
const job = async (id: string) => (await getSql()`select * from outbox_actions where id=${id}`)[0];
async function drain() {
  for (let count = 0; count < 20; count++) if (!await runQueueOnce()) return;
  throw new Error('The queue never settled.');
}
let restore = () => {};
let paths: string[] = [];
/** Refuse every page but the account's own, as a proxy in front of Jellyfin can. */
let pagesRefused = false;

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql(), credential = await encryptCredential(JSON.stringify({ accessToken: refused }));
  await db`insert into users(id,username,role) values(${admin},'failure-admin','admin'),(${member},'failure-member','user')`;
  await db`insert into provider_instances(id,provider,name,base_url,server_identity) values
    (${jellyfin},'jellyfin','Home server','https://jellyfin.invalid','fixture-server'),(${trakt},'trakt','Trakt','https://trakt.invalid',null)`;
  await db`insert into provider_connections(id,user_id,instance_id,status,external_user_id,credentials,settings) values
    (${jellyfinAdmin},${admin},${jellyfin},'connected',${'b'.repeat(32)},${credential},'{}'),
    (${jellyfinMember},${member},${jellyfin},'connected',${jellyfinUser},${credential},'{"importPlayback":true}'),
    (${traktMember},${member},${trakt},'connected','trakt-member','fixture',${{ traktSync: { import: {}, export: { scrobble: true, history: true, progress: true } } }}::jsonb)`;
  for (const [index, id] of [movie, other].entries()) {
    await db`insert into media(id,kind,title,runtime_minutes) values(${id},'movie',${`Failure fixture ${index}`},100)`;
    await db`insert into external_ids(media_id,provider,external_id,media_kind) values(${id},'trakt',${String(910 + index)},'movie')`;
  }
  const original = transport.createProviderTransport;
  const mock = spyOn(transport, 'createProviderTransport').mockImplementation((...args) => {
    if (!String(args[0].baseUrl).includes('jellyfin.invalid')) return original(...args);
    return async (path, init) => {
      paths.push(path);
      if (JSON.stringify(init?.headers ?? {}).includes(refused) || (pagesRefused && path !== '/Users/Me'))
        throw new ProviderHttpError(401);
      if (path === '/Users/Me') return { Id: jellyfinUser, ServerId: 'fixture-server', Policy: {} };
      throw new ProviderHttpError(503);
    };
  });
  restore = () => mock.mockRestore();
});
beforeEach(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql();
  paths = [];
  pagesRefused = false;
  registerProviderActions({ maintenance: false });
  await db`delete from outbox_actions where user_id in (${admin},${member})`;
  await db`delete from notifications where user_id in (${admin},${member})`;
  await db`delete from social_scrobble_deliveries where connection_id=${traktMember}`;
  await db`update provider_connections set status='connected' where user_id in (${admin},${member})`;
});
afterAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  restore();
  const db = getSql();
  await db`delete from users where id in (${admin},${member})`;
  await db`delete from provider_instances where id in (${jellyfin},${trakt})`;
  await db`delete from works where id in (${movie},${other})`;
});

const reject = (kind: string) => enqueueAction({ userId: member, connectionId: jellyfinMember, kind, payload: { mediaId: crypto.randomUUID() } });

run('repeated failures of one cause keep one note, and it returns after the cause was solved', async () => {
  registerActionHandler('jellyfin.user-state', async () => { throw new ProviderHttpError(422); });
  const first = await reject('jellyfin.user-state');
  const second = await reject('jellyfin.user-state');
  const third = await reject('jellyfin.user-state');
  await drain();
  expect((await Promise.all([first, second, third].map(job))).map(row => row.state)).toEqual(['failed', 'failed', 'failed']);
  const [note, ...more] = await notes();
  expect(more).toEqual([]);
  expect(note.user_id).toBe(admin);
  expect(await shown(adminUser)).toHaveLength(1);
  expect((await notificationInbox(adminUser)).items[0]).toMatchObject({ sourceLabel: 'Home server · Tracking delivery',
    destination: `/settings/jobs#job-${jellyfin}-jellyfin.user-state` });

  // A note the person closed stays closed while the same jobs are still failed.
  await markNotification(adminUser, note.id, 'dismiss');
  await reject('jellyfin.user-state');
  await drain();
  expect(await notes()).toHaveLength(1);
  expect(await shown(adminUser)).toHaveLength(0);

  // Once nothing of this cause is left, a new failure is news again.
  for (const row of await getSql()`select id from outbox_actions where state='failed'`) await cancelAction(adminUser, row.id);
  await reject('jellyfin.user-state');
  await drain();
  const again = await notes();
  expect(again.map(row => row.id)).toEqual([note.id]);
  expect(again[0]).toMatchObject({ dismissed_at: null, read_at: null });
  expect(await shown(adminUser)).toHaveLength(1);
});

run('different causes stay apart, and a solved job takes its note off the screen', async () => {
  let failure: Error = new ProviderHttpError(422);
  registerActionHandler('jellyfin.user-state', async () => { if (failure) throw failure; });
  await reject('jellyfin.user-state');
  await drain();
  failure = new ProviderHttpError(404);
  const missing = await reject('jellyfin.user-state');
  await drain();
  expect(await notes()).toHaveLength(2);
  expect(await shown(adminUser)).toHaveLength(2);
  registerActionHandler('jellyfin.user-state', async () => {});
  await retryAction(adminUser, missing);
  await drain();
  expect((await job(missing)).state).toBe('succeeded');
  expect(await shown(adminUser)).toHaveLength(1);
  expect(await notes()).toHaveLength(2);
});

run('notes written before this change stay exactly as they were', async () => {
  registerActionHandler('jellyfin.user-state', async () => { throw new ProviderHttpError(422); });
  const old = await reject('jellyfin.user-state');
  await drain();
  await getSql()`delete from notifications where user_id=${admin}`;
  await notify({ userId: admin, kind: 'external-action', title: 'Earlier note', level: 'persistent', sourceKey: `job-attention:${old}` });
  const before = await notes(), stuck = await job(old);
  await reject('jellyfin.user-state');
  await drain();
  expect((await notes()).filter(note => note.id === before[0].id)).toEqual(before);
  expect(await job(old)).toEqual(stuck);
});

run('a failed Trakt watch is told to its own person and to no admin', async () => {
  registerActionHandler('trakt.scrobble', async () => { throw new ProviderHttpError(404); });
  for (const mediaId of [movie, other])
    await enqueueAction({ userId: member, connectionId: traktMember, kind: 'trakt.scrobble', payload: { mediaId, sessionId: crypto.randomUUID(), event: 'stop', progress: 100 } });
  await drain();
  expect(await notes(admin)).toHaveLength(0);
  expect(await notes(member)).toHaveLength(1);
  expect(await shown(memberUser)).toHaveLength(1);
});

const playback = (event: 'pause' | 'stop', progress: number) => getDb().transaction(tx => enqueuePlaybackActionsInTransaction(tx, member, {
  sessionId: crypto.randomUUID(), connectionId: jellyfinMember, mediaId: movie, jellyfinEvent: event === 'stop' ? 'stop' : 'progress',
  traktEvent: event, positionSeconds: progress, durationSeconds: 100, paused: true,
}));
const sent = () => getSql()`select kind,payload->>'event' as event,(payload->>'progress')::float as progress from outbox_actions where connection_id=${traktMember} order by created_at`;

run('a pause from 80% on is not sent to Trakt, while the stop still is', async () => {
  await playback('pause', 79);
  await playback('pause', 80);
  await playback('pause', 92);
  await playback('stop', 95);
  expect(await sent()).toEqual([
    { kind: 'trakt.scrobble', event: 'pause', progress: 79 }, { kind: 'trakt.scrobble', event: 'stop', progress: 95 },
  ]);
  await getSql()`delete from outbox_actions where connection_id=${traktMember}`;
  // Without playback reports the resume position goes out as a pause too.
  const [{ settings }] = await getSql()`select settings from provider_connections where id=${traktMember}`;
  try {
    await getSql()`update provider_connections set settings=jsonb_set(settings,'{traktSync,export,scrobble}','false') where id=${traktMember}`;
    await playback('pause', 85);
    await playback('pause', 60);
    expect((await sent()).map((row: { kind: string; progress: number }) => [row.kind, row.progress])).toEqual([['trakt.progress', 60]]);
  } finally {
    await getSql()`update provider_connections set settings=${settings}::jsonb where id=${traktMember}`;
  }
});

run('a pause Trakt refuses neither fails nor holds back the finished watch', async () => {
  const events: string[] = [];
  let status = 422;
  const adapter = new TraktAdapter(async path => {
    const event = path.split('/').at(-1)!;
    events.push(event);
    if (event === 'pause') throw new ProviderHttpError(status);
    return { id: 77, action: 'scrobble', progress: 100 };
  }, 'fixture');
  const [connection] = await getSql()`select id,user_id as "userId",account_generation as "accountGeneration",settings from provider_connections where id=${traktMember}`;
  const context = { adapter, connection, sync: { scrobble: true } } as unknown as Parameters<typeof executeLiveScrobbleToAdapter>[3];
  registerActionHandler('trakt.scrobble', async action => executeLiveScrobbleToAdapter(action.userId, action.connectionId!, action.payload, context));
  const enqueue = (event: string, progress: number, mediaId = movie) => enqueueAction({ userId: member, connectionId: traktMember, kind: 'trakt.scrobble',
    payload: { mediaId, sessionId: crypto.randomUUID(), event, progress } });
  const pause = await enqueue('pause', 79);
  const stop = await enqueue('stop', 100);
  // Queued by an older version, before the limit existed.
  const late = await enqueue('pause', 90, other);
  await drain();
  expect((await job(pause)).state).toBe('succeeded');
  expect((await job(stop)).state).toBe('succeeded');
  expect((await job(late)).state).toBe('succeeded');
  expect(events).toEqual(['pause', 'stop']);
  expect(await notes()).toHaveLength(0);
  // An account problem is not about the pause and still has to be seen.
  status = 401;
  const account = await enqueue('pause', 50);
  await drain();
  expect(await job(account)).toMatchObject({ state: 'failed' });
  expect(await notes(member)).toHaveLength(1);
});

run('a stop Trakt already knows from Coast counts as done, and any other conflict still fails', async () => {
  const db = getSql();
  const [{ account }] = await db`select sync_account_id as account from provider_connections where id=${traktMember}`;
  expect(account).toBeTruthy();
  const adapter = new TraktAdapter(async () => { throw new ProviderHttpError(409); }, 'fixture');
  const [connection] = await db`select id,user_id as "userId",sync_account_id as "syncAccountId",account_generation as "accountGeneration",settings from provider_connections where id=${traktMember}`;
  const context = { adapter, connection, sync: { scrobble: true } } as unknown as Parameters<typeof executeLiveScrobbleToAdapter>[3];
  registerActionHandler('trakt.scrobble', async action => executeLiveScrobbleToAdapter(action.userId, action.connectionId!, action.payload, context));
  const stop = async (mediaId = movie) => {
    const sessionId = crypto.randomUUID();
    const id = await enqueueAction({ userId: member, connectionId: traktMember, kind: 'trakt.scrobble', payload: { mediaId, sessionId, event: 'stop', progress: 100 } });
    await drain();
    const [delivery] = await db`select state from social_scrobble_deliveries where session_id=${sessionId}`;
    const result = { job: (await job(id)).state, delivery: delivery.state };
    await db`delete from outbox_actions where id=${id}`;
    return result;
  };
  const failed = { job: 'failed', delivery: 'uncertain' }, done = { job: 'succeeded', delivery: 'confirmed' };
  // Jellyfin's own watched mark, which Coast sent to Trakt a minute ago.
  const [watch] = await db`insert into tracking_events(user_id,media_id,source,action,occurred_at,applied)
    values(${member},${movie},'jellyfin','watch',now()-interval '1 minute',true) returning id`;
  try {
    expect(await stop()).toEqual(failed);
    await db`insert into watch_provider_links(account_id,media_id,reference,watch_id,linked_at) values(${account},${movie},'4401',${watch.id},now()-interval '1 hour')`;
    expect(await stop()).toEqual(failed);
    await db`update watch_provider_links set linked_at=now()-interval '1 minute' where reference='4401'`;
    // A play that only came from Trakt is no delivery by Coast.
    await db`update tracking_events set source='trakt' where id=${watch.id}`;
    expect(await stop()).toEqual(failed);
    await db`update tracking_events set source='jellyfin' where id=${watch.id}`;
    // Neither is an old watch sent just now, nor the watch of another title.
    await db`update tracking_events set occurred_at=now()-interval '3 days' where id=${watch.id}`;
    expect(await stop()).toEqual(failed);
    await db`update tracking_events set occurred_at=now()-interval '1 minute' where id=${watch.id}`;
    expect(await stop(other)).toEqual(failed);
    await db`delete from notifications where user_id in (${admin},${member})`;
    expect(await stop()).toEqual(done);
    expect(await notes()).toHaveLength(0);
    expect(await db`select id from tracking_events where user_id=${member} and action='watch'`).toHaveLength(1);
  } finally {
    await db`delete from watch_provider_links where reference='4401'`;
    await db`delete from tracking_events where user_id=${member}`;
  }
});

const delta = (userId: string, connectionId: string) => enqueueAction({ userId, connectionId, kind: 'jellyfin.delta', purpose: 'live',
  payload: { scope: 'user', video: ['c'.repeat(32)], music: [], reading: [] } });
const connection = async (id: string) => (await getSql()`select * from provider_connections where id=${id}`)[0];

run('a refused Jellyfin sign-in is told once, holds the account and resumes after signing in', async () => {
  const before = await connection(jellyfinMember);
  const failed = await delta(member, jellyfinMember);
  const waiting = await delta(member, jellyfinMember);
  await drain();
  expect(await connection(jellyfinMember)).toMatchObject({ status: 'error', credentials: before.credentials, settings: before.settings,
    account_generation: before.account_generation, external_user_id: jellyfinUser });
  expect(await job(failed)).toMatchObject({ state: 'failed' });
  expect(await job(waiting)).toMatchObject({ state: 'pending', attempts: 0 });
  expect(await notes(member)).toHaveLength(1);
  expect(await notes(admin)).toHaveLength(1);
  expect((await notes(admin))[0].title).toContain('failure-member');
  expect(await shown(memberUser)).toHaveLength(1);
  expect((await connection(jellyfinAdmin)).status).toBe('connected');

  // A shared read cannot hold the whole server up. It ends without another note.
  const shared = await enqueueAction({ userId: member, connectionId: jellyfinMember, kind: 'jellyfin.library', payload: {} });
  await drain();
  expect((await job(shared)).state).toBe('failed');
  expect(await notes()).toHaveLength(2);

  await getSql()`update outbox_actions set state='cancelled' where id=${failed}`;
  await saveConnection(member, jellyfin, jellyfinUser, 'failure-member', { accessToken: accepted }, {}, true);
  expect(await connection(jellyfinMember)).toMatchObject({ status: 'connected', settings: before.settings, account_generation: before.account_generation });
  expect(await shown(memberUser)).toHaveLength(0);
  expect(await shown(adminUser)).toHaveLength(0);
  expect(await notes()).toHaveLength(2);
  await drain();
  expect((await job(waiting)).attempts).toBeGreaterThan(0);

  // Refused again later: the same two notes come back, as unread.
  await getSql()`update provider_connections set credentials=${before.credentials} where id=${jellyfinMember}`;
  await delta(member, jellyfinMember);
  await getSql()`update outbox_actions set next_attempt_at=now() where state='pending'`;
  await drain();
  expect((await connection(jellyfinMember)).status).toBe('error');
  expect(await notes()).toHaveLength(2);
  expect(await shown(memberUser)).toHaveLength(1);
  expect(await shown(adminUser)).toHaveLength(1);
});

run('an admin whose own sign-in is refused gets one note, not two', async () => {
  await delta(admin, jellyfinAdmin);
  await drain();
  expect((await connection(jellyfinAdmin)).status).toBe('error');
  expect(await notes()).toHaveLength(1);
});

run('one refused page does not cost a working sign-in', async () => {
  const { credentials } = await connection(jellyfinMember);
  try {
    await getSql()`update provider_connections set credentials=${await encryptCredential(JSON.stringify({ accessToken: accepted }))} where id=${jellyfinMember}`;
    pagesRefused = true;
    const id = await delta(member, jellyfinMember);
    await drain();
    expect(await job(id)).toMatchObject({ state: 'failed' });
    expect(paths).toContain('/Users/Me');
    expect((await connection(jellyfinMember)).status).toBe('connected');
  } finally {
    await getSql()`update provider_connections set credentials=${credentials} where id=${jellyfinMember}`;
  }
});
