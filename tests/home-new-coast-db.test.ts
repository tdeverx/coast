// A managed profile in the new interface: only what its home allows at every address, and nothing it asks for reaches Seerr before the owner of the home said yes.
import { afterAll, beforeAll, beforeEach, expect, spyOn, test } from 'bun:test';
import { eq, sql } from 'drizzle-orm';
import { closeDb, getDb, getSql } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { ingestMetadata } from '../src/lib/catalogue/service.server';
import { SeerrAdapter, SeerrPermission } from '../src/lib/providers/seerr/adapter.server';
import * as tmdb from '../src/lib/providers/tmdb/connection.server';
import { TmdbAdapter } from '../src/lib/providers/tmdb/adapter.server';
import * as accounts from '../src/lib/providers/seerr/connection.server';
import { executeSeerrManagement, executeSeerrRequest } from '../src/lib/providers/seerr/requests.server';
import { askAhead } from '../src/lib/providers/seerr/follows.server';
import { visibleTitles } from '../src/lib/server/auth/home-limits.server';
import { managedNextRoute, managedRoute } from '../src/lib/server/auth/managed-library.server';
import { createFirstAdmin, createUser, updateMemberFeatures, type SessionUser } from '../src/lib/server/auth';
import { getFeatureConfig } from '../src/lib/server/features';
import { jobExecution } from '../src/lib/server/queue/execution';
import { handler } from '../src/lib/server/api/index.server';

const enabled = process.env.COAST_DB_TEST === '1', run = enabled ? test : test.skip, password = 'Home-new-coast-fixture!';
const folder = 'a'.repeat(32), other = 'c'.repeat(32), scan = crypto.randomUUID(), marker = 'Forbidden';
/** `parent` runs the home and manages no Seerr. `boss` is the admin. */
let boss: SessionUser, parent: SessionUser, child: SessionUser, profile: string, jellyfin: string, seerr: typeof s.providerInstances.$inferSelect;
const connections: Record<string, typeof s.providerConnections.$inferSelect> = {}, titles: Record<string, string> = {}, episodes: string[] = [];
type Held = { id: number; status: number; is4k: boolean; type: string; requestedBy: { id: number }; seasons: { seasonNumber: number; status: number }[]; serverId: number };
let held: Held[] = [], calls: string[] = [], number = 700, permissions: Record<string, number> = {}, restore = () => {};
const outside = (id: number) => ({ provider: 'tmdb' as const, externalId: String(id) });

async function call(who: SessionUser, method: string, address: string, body?: unknown) {
  const url = new URL(address, 'http://coast.local/api/v1/');
  const response = await handler({ request: new Request(url, { method, ...(body ? { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } } : {}) }), url, params: { path: url.pathname.slice('/api/v1/'.length) }, locals: { user: who }, setHeaders() {}, cookies: { get() {}, set() {}, delete() {} } } as unknown as Parameters<typeof handler>[0]);
  const text = await response.text();
  return { status: response.status, text, json: () => JSON.parse(text) };
}
const find = async (userId: string) => {
  const connection = connections[`${userId}:seerr`]!, linked = connections[`${userId}:jellyfin`]!, me = Number(connection.externalUserId), account = { id: me, permissions: permissions[userId]! };
  const adapter = new SeerrAdapter(async (path, init) => {
    const method = init?.method ?? 'GET', at = path.replace('/api/v1', '').split('?')[0]!, id = Number(at.split('/')[2]), one = held.find((entry) => entry.id === id);
    if (at === '/auth/me') return account;
    if (at.startsWith('/movie/')) return { id, seasons: [] };
    if (at.startsWith('/tv/')) return { id, seasons: [1, 2].map((seasonNumber) => ({ seasonNumber, episodeCount: 2 })), mediaInfo: { id: 1, status: 2, requests: held.filter(({ type }) => type === 'tv') } };
    if (at.endsWith('/quota')) return { movie: { restricted: false }, tv: { restricted: false } };
    if (at.startsWith('/service/')) return [{ id: 0, name: 'Main', is4k: false, isDefault: true }];
    if (method !== 'GET') calls.push(`${me} ${method} ${at}`);
    if (method === 'POST' && at === '/request') {
      const asked = JSON.parse(String(init!.body)), made: Held = { id: ++number, status: 1, is4k: false, type: asked.mediaType, requestedBy: { id: me }, serverId: 0, seasons: (asked.seasons ?? []).map((seasonNumber: number) => ({ seasonNumber, status: 1 })) };
      held.push(made); return made;
    }
    if (method === 'POST' && one) { one.status = at.endsWith('approve') ? 2 : 3; return one; }
    if (method === 'GET' && one) return one;
    throw new Error(`Unexpected ${method} ${at}`);
  }, 'fixture', me);
  return { adapter, ...(userId === child.id ? { homeQuotaRemaining: async () => Infinity } : {}), instance: seerr, connection, account, linkedJellyfinUserId: linked.externalUserId, scope: { userId, instanceId: seerr.id, connectionId: connection.id, accountGeneration: connection.accountGeneration, externalUserId: connection.externalUserId,
    linkedInstanceId: jellyfin, linkedConnectionId: linked.id, linkedGeneration: linked.accountGeneration, linkedExternalUserId: linked.externalUserId } };
};
/** Sends everything that waits to the stand-in, the way the queue would. */
async function deliver() {
  for (;;) {
    const [next] = await getSql()<{ id: string }[]>`select id from outbox_actions where state = 'pending' and kind in ('seerr.request', 'seerr.manage') order by created_at limit 1`;
    if (!next) return;
    const [action] = await getDb().update(s.outboxActions).set({ state: 'running', attempts: 1 }).where(eq(s.outboxActions.id, next.id)).returning();
    await jobExecution.run({ id: action.id, attempts: 1, purpose: 'interactive', started: performance.now(), checkpoints: 0 }, () => (action.kind === 'seerr.request' ? executeSeerrRequest : executeSeerrManagement)(action as never, find as never));
    await getDb().delete(s.outboxActions).where(eq(s.outboxActions.id, action.id));
  }
}
const notes = async (who: SessionUser, kind: string) => (await getSql()<{ title: string }[]>`select title from notifications where user_id = ${who.id} and kind = ${kind} order by created_at`).map(({ title }) => title);
const waiting = async () => (await getSql()<{ jobs: number; holds: number }[]>`select (select count(*)::int from outbox_actions where kind like 'seerr.%') as jobs, (select count(*)::int from request_holds) as holds`)[0]!;
const row = async (id: string) => (await getSql()`select state, home_waits, home_yes_by, external_id, seasons, decline_reason from media_requests where id = ${id}`)[0]!;
const ask = async (title: string, more: object = {}) => call(child, 'POST', 'requests', { mediaId: titles[title], instanceId: seerr.id, is4k: false, seasons: [], watchlist: false, ...more });
const limits = (values: Record<string, unknown>) => getDb().update(s.homeProfiles).set(values).where(eq(s.homeProfiles.id, profile));
/** Automations hold every request for a turn of theirs. These are about what comes before that. */
const queues = async (on: boolean) => { await getSql()`update automations set enabled = ${on} where true`.catch(() => {}); };

beforeAll(async () => {
  if (!enabled) return;
  const db = getDb();
  boss = (await createFirstAdmin({ username: 'home-boss', password })).user;
  parent = await createUser(boss, { username: 'home-parent', password });
  await updateMemberFeatures(boss, parent.id, { permissions: { homeProfiles: true, newInterface: true, requests: true }, preferences: { homeProfiles: true, newInterface: true, requests: true } } as never);
  const [user] = await db.insert(s.users).values({ username: 'home-child', settings: { profile: { displayName: 'Robin' }, featurePermissions: { requests: true } }, accessDefaults: { libraryOnly: true } } as never).returning();
  child = { id: user!.id, username: user!.username, email: null, role: 'user', owner: false, settings: user!.settings, access: { libraryOnly: true } } as never;
  const [server] = await db.insert(s.providerInstances).values({ provider: 'jellyfin', name: 'Fixture', baseUrl: 'https://fixture.invalid', serverIdentity: 'fixture-server' }).returning();
  jellyfin = server!.id;
  [seerr] = await db.insert(s.providerInstances).values({ provider: 'seerr', name: 'Asking', baseUrl: 'https://fixture.invalid', linkedMediaInstanceId: jellyfin }).returning() as [typeof seerr];
  for (const [index, who] of [boss, parent, child].entries()) {
    permissions[who.id] = who === boss ? SeerrPermission.REQUEST | SeerrPermission.MANAGE_REQUESTS : SeerrPermission.REQUEST;
    [connections[`${who.id}:jellyfin`]] = await db.insert(s.providerConnections).values({ userId: who.id, instanceId: jellyfin, externalUserId: String(index).repeat(32), credentials: 'fixture', status: 'connected' }).returning();
    [connections[`${who.id}:seerr`]] = await db.insert(s.providerConnections).values({ userId: who.id, instanceId: seerr.id, externalUserId: String(40 + index), settings: { seerrPermissions: permissions[who.id] } }).returning();
  }
  const own = connections[`${child.id}:jellyfin`]!, theirs = connections[`${parent.id}:jellyfin`]!;
  await db.update(s.providerInstances).set({ settings: { screenLibraryCensus: { [folder]: { serverIdentity: 'fixture-server', scanId: scan, expiresAt: new Date(Date.now() + 6e6).toISOString() } } } as never }).where(eq(s.providerInstances.id, jellyfin));
  [{ id: profile }] = await db.insert(s.homeProfiles).values({ ownerId: parent.id, memberId: child.id, libraries: [`${theirs.id}:${folder}`], maximumRating: 12, hideUnrated: true, policy: { jellyfin: {} } }).returning() as unknown as [{ id: string }];
  await db.insert(s.onboardingProvisioning).values({ userId: child.id, connectionId: theirs.id, authorityInstanceId: jellyfin, accountGeneration: theirs.accountGeneration, folders: [folder], remoteId: own.externalUserId, state: 'complete', lifecycle: 'active' });
  await db.insert(s.syncCheckpoints).values({ connectionId: own.id, kind: 'jellyfin-seed', cursor: own.accountGeneration, completedAt: new Date() });

  /** A title: what is known of its rating, whether it was looked up, and the folder it is in, for whoever has a library. */
  const make = async (key: string, title: string, { kind = 'movie', rating, looked = true, where }: { kind?: 'movie' | 'show'; rating?: string; looked?: boolean; where?: string } = {}) => {
    const id = (await ingestMetadata({ ...outside(700_000 + Object.keys(titles).length), kind, title, overview: `${title} overview`, releaseDate: '2020-01-01' })).id;
    titles[key] = id;
    await getSql()`update metadata_snapshots set certificate = ${rating ?? null}, raw = raw || ${{ detailLoaded: looked }}::jsonb where media_id = ${id}`;
    if (where) await shelve(id, kind, where, rating);
    return id;
  };
  const shelve = async (mediaId: string, kind: string, where: string, rating?: string) => {
    const [item] = await db.insert(s.providerItems).values({ instanceId: jellyfin, externalId: crypto.randomUUID().replaceAll('-', ''), kind, mediaId, snapshot: { screenAccess: { libraries: { [where]: { scanId: scan, sourceType: 'Library', officialRating: rating ?? null, tags: [] } } } } } as never).returning();
    for (const [who, connection] of [[parent, theirs], [child, own]] as const)
      await db.insert(s.availability).values({ userId: who.id, connectionId: connection.id, providerItemId: item!.id, mediaId, sourceId: 'default', state: 'available', verifiedAt: new Date() } as never);
  };
  await make('kept', 'Quiet Lantern', { rating: 'PG', where: folder });
  await make('mature', `${marker} mature lantern`, { rating: '18', where: folder });
  await make('unrated', `${marker} unrated lantern`, { where: folder });
  await make('elsewhere', `${marker} elsewhere lantern`, { rating: 'PG', where: other });
  await make('fine', 'Lantern Bay', { rating: 'PG' });
  await make('outMature', `${marker} outside lantern`, { rating: '18' });
  await make('outUnrated', `${marker} nameless lantern`);
  await make('unseen', `${marker} unseen lantern`, { looked: false });
  await make('strange', `${marker} strange lantern`, { rating: 'Odd label' });
  await make('series', 'Lantern Road', { kind: 'show', rating: 'PG' });
  await make('outSeries', `${marker} series lantern`, { kind: 'show', rating: 'TV-MA' });
  for (const show of ['series', 'outSeries']) for (const season of [1, 2]) {
    const { id: seasonId } = await ingestMetadata({ provider: 'tmdb', externalId: `${titles[show]}:season:${season}`, kind: 'season', title: `Season ${season}`, seasonNumber: season }, { showId: titles[show]! });
    for (const episode of [1, 2]) {
      const [made] = await db.insert(s.media).values({ kind: 'episode', title: show === 'series' ? `Mile ${episode}` : `${marker} mile`, sortTitle: 'mile', releaseDate: '2020-01-01' } as never).returning();
      await db.insert(s.episodes).values({ mediaId: made!.id, showId: titles[show]!, seasonId, seasonNumber: season, episodeNumber: episode });
      if (show === 'outSeries') episodes.push(made!.id);
    }
  }
  // Everything was started or kept once, before there was a limit, so nothing is out of sight only because it is untouched.
  for (const mediaId of Object.values(titles)) await db.insert(s.trackingState).values({ userId: child.id, mediaId, watchlist: true, positionSeconds: 90, durationSeconds: 900, lastWatchedAt: new Date() } as never);
  const spy = spyOn(accounts, 'getSeerr').mockImplementation(find as never);
  restore = () => spy.mockRestore();
});
afterAll(async () => { restore(); await closeDb(); });
beforeEach(async () => {
  if (!enabled) return;
  held = []; calls = []; permissions[parent.id] = SeerrPermission.REQUEST;
  await limits({ maximumRating: 12, hideUnrated: true, policy: { jellyfin: {} } });
  await queues(false);
  for (const table of ['outbox_actions', 'media_requests', 'request_follows', 'notifications']) await getSql().unsafe(`delete from ${table}`);
});

run('a home profile follows the interface of its owner, and keeps to movies and shows', async () => {
  const { features } = await getFeatureConfig(child.id);
  expect(features).toMatchObject({ newInterface: true, screen: true, requests: true, social: false, personalisation: false, parties: false, music: false, game: false });
  await updateMemberFeatures(boss, parent.id, { preferences: { newInterface: false } } as never);
  expect((await getFeatureConfig(child.id)).features.newInterface).toBe(false);
  await updateMemberFeatures(boss, parent.id, { preferences: { newInterface: true } } as never);
});

run('the limit counts for what is in the library and for what is not', async () => {
  const seen = async () => { const ids = await visibleTitles(child.id, Object.values(titles)); return Object.keys(titles).filter((key) => ids.includes(titles[key]!)); };
  expect(await seen()).toEqual(['kept', 'fine', 'series']);
  // Unrated titles may be allowed. One that was never looked up still isn't known to be unrated.
  await limits({ hideUnrated: false });
  expect(await seen()).toEqual(['kept', 'unrated', 'fine', 'outUnrated', 'series']);
  await limits({ hideUnrated: true, maximumRating: 0 });
  expect(await seen()).toEqual([]);
  // Tags are only known of what is in the library.
  await limits({ maximumRating: 12, policy: { jellyfin: { BlockedTags: ['violence'] } } });
  expect(await seen()).toEqual(['kept']);
  // The library put together at once says the same as title by title, whatever the limits.
  for (const values of [{}, { hideUnrated: false }, { maximumRating: 0 }, { maximumRating: null }, { maximumRating: null, hideUnrated: false }, { libraries: [] }, { policy: { jellyfin: { AllowedTags: ['calm'] } } }]) {
    const [kept] = await getDb().select().from(s.homeProfiles).where(eq(s.homeProfiles.id, profile));
    await limits({ maximumRating: 12, hideUnrated: true, policy: { jellyfin: {} }, ...values });
    expect(Array.from(await getSql()`select title from media where coast_managed_work_visible(${child.id}, id) <> (id in (select coast_home_library(${child.id})))`), JSON.stringify(values)).toEqual([]);
    await limits({ libraries: kept!.libraries });
  }
  expect(await visibleTitles(parent.id, Object.values(titles))).toHaveLength(Object.keys(titles).length);
});

const lists = ['library?type=watch', 'library?type=watch&scope=all', 'library?view=overview', 'library?q=lantern', 'library/types', 'library/shelf?kind=movie', 'library/shelf?kind=show', 'library/shelf?kind=movie&kept=true', 'library/recent', 'library/recent?type=watch', 'progress/experiment',
  'progress/experiment?tab=watching', 'progress/experiment?tab=later', 'search?q=lantern&scope=library', 'search?q=lantern&scope=all', 'search?q=forbidden&scope=all', 'search?q=mile', 'requests', 'requests/mine', 'requests/follows', 'requests/moving'];
run('no open address tells of a title that is not allowed', async () => {
  // Even what was asked for before the limit was set.
  await getDb().insert(s.mediaRequests).values({ userId: child.id, instanceId: seerr.id, mediaId: titles.fine!, seasons: [], homeWaits: true });
  const all = Object.values(titles).join(','), found: string[] = [], answers: Record<string, number> = {};
  for (const address of [...lists, `library/cards?ids=${all}`, `cards?ids=${all}`, `heroes?ids=${all}`]) {
    const { status, text } = await call(child, 'GET', address);
    expect(managedNextRoute(`/api/v1/${address.split('?')[0]}`, 'GET'), address).toBe('api');
    answers[address] = status;
    if (text.includes(marker)) found.push(address);
  }
  expect(found).toEqual([]);
  expect(Object.entries(answers).filter(([, status]) => status !== 200)).toEqual([]);
  // What is allowed is there, so the lists above aren't only empty.
  expect((await call(child, 'GET', 'search?q=lantern&scope=library')).text).toContain('Lantern Bay');
  expect((await call(child, 'GET', 'library/shelf?kind=movie')).text).toContain(titles.kept!);
  // The same addresses do tell the owner.
  expect((await call(parent, 'GET', 'search?q=lantern&scope=library')).text).toContain(marker);
});

run('a title that is not allowed is not there, whatever is asked of it', async () => {
  const parts = ['', '/episodes', '/episodes?season=1', '/next', '/playable', '/actions'];
  for (const key of ['mature', 'unrated', 'elsewhere', 'outMature', 'outUnrated', 'unseen', 'strange', 'outSeries']) for (const id of [titles[key]!, ...(key === 'outSeries' ? episodes : [])]) {
    for (const address of [...parts.map((part) => `media/${id}${part}`), `cards/${id}/parents`, `artwork/fallback/${id}/poster`]) expect([address, (await call(child, 'GET', address)).status]).toEqual([address, 404]);
    for (const address of [`requests/options?mediaId=${id}`, `requests/about?mediaId=${id}`]) expect((await call(child, 'GET', address)).text).not.toContain(marker);
  }
  expect((await call(child, 'GET', 'progress/experiment?username=home-parent')).status).toBe(404);
  for (const key of ['kept', 'fine', 'series']) expect((await call(child, 'GET', `media/${titles[key]}`)).status).toBe(200);
});

run('what is only known outside is looked up first, and shown when its rating is known to be fine', async () => {
  const known: Record<string, string | null> = { 990001: 'PG', 990002: '18', 990003: '' };
  const fake = spyOn(tmdb, 'getTmdb').mockResolvedValue(new TmdbAdapter(async (path) => {
    const id = /\/3\/movie\/(\d+)/.exec(path)?.[1];
    if (path.startsWith('/3/search/multi')) return { page: 1, total_pages: 1, results: Object.keys(known).concat('990004').map((one) => ({ id: Number(one), media_type: 'movie', title: `Far beacon ${one}`, release_date: '2020-01-01' })) };
    // The last one can't be looked up at all.
    if (!id || !(id in known)) throw new Error('Not reachable');
    return { id: Number(id), title: `Far beacon ${id}`, release_date: '2020-01-01', release_dates: { results: [{ iso_3166_1: 'GB', release_dates: [{ certification: known[id], type: 3, release_date: '2020-01-01' }] }] } };
  }) as never);
  try {
    const found = async (who: SessionUser) => (await call(who, 'GET', 'search?q=far%20beacon&scope=all')).text.match(/Far beacon \d+/g) ?? [];
    expect([...new Set(await found(child))]).toEqual(['Far beacon 990001']);
    expect([...new Set(await found(parent))].sort()).toEqual(['Far beacon 990001', 'Far beacon 990002', 'Far beacon 990003', 'Far beacon 990004']);
  } finally { fake.mockRestore(); }
});

run('everything else stays closed', () => {
  const id = crypto.randomUUID(), at = (path: string, method = 'GET') => managedRoute(path, method) || managedNextRoute(path, method);
  for (const path of ['/discover', '/lists', '/people', '/profile', '/worlds', '/backstage', '/planning', '/music', '/genres', '/friends', '/admin', '/search/x', '/for-you/x']) expect([path, !!at(path)]).toEqual([path, false]);
  for (const path of ['discover', 'discover/browse', 'for-you/studios', 'for-you/networks', 'lists', 'lists/rows', 'collection', 'profile/activity', 'people', 'admin/members', 'requests/waiting', `requests/${id}/room`, `media/${id}/reviews`, `media/${id}/friends`, 'trailer', 'social/words', 'missing', 'worlds', 'sequence', `media/${id}/tracking`])
    expect([path, !!at(`/api/v1/${path}`)]).toEqual([path, false]);
  for (const path of ['library', 'search', `media/${id}`, 'cards', 'heroes', 'requests/mine', `library/shelf`]) expect([path, !!at(`/api/v1/${path}`, 'POST')]).toEqual([path, false]);
  expect(at('/for-you', 'POST')).toBeFalsy();
});

run('what a profile asks for waits for the owner of its home, and nobody else hears of it', async () => {
  const asked = await ask('fine'), { id } = asked.json();
  expect(asked.status, asked.text).toBe(200);
  expect(await row(id)).toMatchObject({ state: 'pending', home_waits: true, external_id: null });
  expect(await waiting()).toEqual({ jobs: 0, holds: 0 });
  expect(await notes(parent, 'home-request')).toEqual(['Robin wants Lantern Bay']);
  expect(await notes(boss, 'home-request')).toEqual([]);
  // The owner's sidebar has it next to their own, with who asked. The profile's own doesn't say it a second time, and an admin's says nothing.
  const sidebar = async (who: SessionUser) => (await call(who, 'GET', 'requests?preview=true')).json();
  expect(await sidebar(parent)).toMatchObject({ total: 0, home: { total: 1, items: [{ title: 'Lantern Bay', captionActor: { username: 'Robin' } }] } });
  expect((await sidebar(child)).home).toBeUndefined(); expect(await sidebar(boss)).toMatchObject({ total: 0 });
  await deliver();
  expect(calls).toEqual([]);
  // It is in their own list, and says who it waits for.
  expect((await call(child, 'GET', 'requests/mine')).json()).toMatchObject([{ id, held: 'home', sent: false }]);
  // The admin neither sees nor answers it.
  expect((await call(boss, 'GET', 'requests/waiting')).text).not.toContain(id);
  expect((await call(boss, 'GET', `requests/${id}`)).status).toBe(404);
  expect((await call(boss, 'POST', `requests/${id}`, { action: 'approve' })).status).toBe(403);
  expect((await call(child, 'POST', `requests/${id}`, { action: 'approve' })).status).toBe(403);
  expect((await call(parent, 'GET', 'requests/waiting')).json()).toMatchObject({ may: false, people: [{ requests: [{ id, home: true }] }] });
  expect(await row(id)).toMatchObject({ home_waits: true });
});

run('a yes sends it on, and Seerr has it from the profile', async () => {
  const { id } = (await ask('fine')).json();
  expect((await call(parent, 'POST', `requests/${id}`, { action: 'approve' })).status).toBe(200);
  expect(await row(id)).toMatchObject({ home_waits: false, home_yes_by: parent.id, state: 'pending' });
  expect(await notes(parent, 'home-request')).toEqual([]);
  await release(); await deliver();
  expect(calls).toEqual(['42 POST /request']);
  expect((await call(boss, 'GET', 'requests/waiting')).text).toContain(id);
  expect((await call(parent, 'POST', `requests/${id}`, { action: 'decline' })).status).toBeGreaterThanOrEqual(400);
});
/** The turn of the automations, when they hold requests. */
const release = async () => {
  const freed = await getSql()<{ id: string }[]>`update request_holds set released_at = now() where released_at is null returning request_id as id`;
  for (const { id } of freed) await getSql()`insert into outbox_actions(user_id, connection_id, kind, payload) select r.user_id, c.id, 'seerr.request', jsonb_build_object('requestId', r.id::text) from media_requests r join provider_connections c on c.user_id = r.user_id and c.instance_id = r.instance_id where r.id = ${id}`;
};

run('an owner who answers in Seerr too says yes once', async () => {
  permissions[parent.id] = SeerrPermission.REQUEST | SeerrPermission.MANAGE_REQUESTS;
  await getSql()`update provider_connections set settings = settings || ${{ seerrPermissions: permissions[parent.id] }}::jsonb where user_id = ${parent.id} and instance_id = ${seerr.id}`;
  const { id } = (await ask('fine')).json();
  await call(parent, 'POST', `requests/${id}`, { action: 'approve' });
  await release(); await deliver();
  expect(calls).toEqual(['42 POST /request', `41 POST /request/${number}/approve`]);
  expect((await row(id)).state).toBe('approved');
  await getSql()`update provider_connections set settings = settings || ${{ seerrPermissions: SeerrPermission.REQUEST }}::jsonb where user_id = ${parent.id} and instance_id = ${seerr.id}`;
});

run('a no is told with its reason, and Seerr never hears of it', async () => {
  const { id } = (await ask('fine')).json();
  expect((await call(parent, 'POST', `requests/${id}`, { action: 'decline', reason: 'After your exams' })).status).toBe(200);
  expect(await row(id)).toMatchObject({ state: 'declined', home_waits: false, decline_reason: 'After your exams' });
  expect(await notes(child, 'request')).toHaveLength(1);
  await deliver();
  expect(calls).toEqual([]);
});

run('nothing outside the limit can be asked for, followed, or let through after the limit changed', async () => {
  for (const key of ['mature', 'unrated', 'elsewhere', 'outMature', 'outUnrated', 'unseen', 'strange']) expect([key, (await ask(key)).status]).toEqual([key, 404]);
  expect((await ask('outSeries', { seasons: [1] })).status).toBe(404);
  expect((await call(child, 'POST', 'requests/follow', { mediaId: titles.outSeries, mode: 'auto', on: true })).status).toBeGreaterThanOrEqual(400);
  const { id } = (await ask('fine')).json();
  await limits({ maximumRating: 0 });
  expect((await call(parent, 'POST', `requests/${id}`, { action: 'approve' })).status).toBe(409);
  await limits({ maximumRating: 12 });
  await call(parent, 'POST', `requests/${id}`, { action: 'approve' });
  // And once more where it is sent.
  await limits({ maximumRating: 0 });
  await release();
  await deliver().catch(() => {});
  expect(calls).toEqual([]);
});

run('it can be changed and taken back while it waits, and not changed after the yes', async () => {
  const { id } = (await ask('series', { seasons: [1] })).json();
  const changed = await call(child, 'POST', `requests/${id}`, { action: 'change', seasons: [2], is4k: false });
  expect([changed.status, (await row(id)).seasons.join()]).toEqual([200, '2']);
  await call(parent, 'POST', `requests/${id}`, { action: 'approve' });
  expect((await call(child, 'POST', `requests/${id}`, { action: 'change', seasons: [1, 2], is4k: false })).status).toBe(409);
  const { id: second } = (await ask('fine')).json();
  expect((await call(child, 'POST', `requests/${second}`, { action: 'cancel' })).status).toBe(200);
  expect(await row(second)).toMatchObject({ state: 'cancelled', home_waits: false });
  expect(await notes(parent, 'home-request')).toEqual([]);
});

run('a bump while it waits is for the owner of the home', async () => {
  const { id } = (await ask('fine')).json();
  await getSql()`update media_requests set created_at = now() - interval '2 days' where id = ${id}`;
  expect((await call(child, 'POST', `requests/${id}/bump`, {})).status).toBe(200);
  expect(await notes(parent, 'home-request')).toEqual(['Robin still wants Lantern Bay']);
  expect(await notes(boss, 'request-bump')).toEqual([]);
});

run('a show that asks for itself waits for the owner too', async () => {
  const followed = await call(child, 'POST', 'requests/follow', { mediaId: titles.series, instanceId: seerr.id, mode: 'auto', on: true });
  expect(followed.status).toBe(200);
  await askAhead();
  await deliver();
  expect(calls).toEqual([]);
  expect((await getSql()`select count(*)::int as n from media_requests where user_id = ${child.id} and not home_waits`)[0]!.n).toBe(0);
  expect(await notes(parent, 'home-request')).toEqual(['Robin wants Lantern Road']);
});

run('a home on classic Coast keeps to its library', async () => {
  await updateMemberFeatures(boss, parent.id, { preferences: { newInterface: false } } as never);
  expect((await ask('fine')).status).toBe(404);
  expect((await call(child, 'GET', `requests/options?mediaId=${titles.fine}`)).json()).toEqual({ destinations: [] });
  await updateMemberFeatures(boss, parent.id, { preferences: { newInterface: true } } as never);
});

run('a long list is still quick', async () => {
  const db = getDb();
  await db.execute(sql`with made as (insert into media(kind, title) select 'movie', 'Filler ' || n from generate_series(1, 2000) n returning id)
    insert into metadata_snapshots(media_id, provider, title, certificate, region, raw) select id, 'tmdb', 'Filler', 'PG', 'GB', '{"detailLoaded":true}'::jsonb from made`);
  await getSql()`analyze`;
  const start = performance.now(), found = await call(child, 'GET', 'search?q=filler&scope=library'), took = performance.now() - start;
  expect(found.json().items).toHaveLength(100);
  // It is a second on a slow machine. Title by title it was half a minute.
  expect(took).toBeLessThan(5000);
});
