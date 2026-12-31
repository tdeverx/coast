// A managed profile in the new interface: only what its home allows at every address, and nothing it asks for reaches Seerr before the owner of the home said yes.
import { afterAll, beforeAll, beforeEach, expect, spyOn, test } from 'bun:test';
import { eq, sql } from 'drizzle-orm';
import { closeDb, getDb, getSql } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { ingestMetadata } from '../src/lib/catalogue/service.server';
import { SeerrAdapter, SeerrPermission } from '../src/lib/providers/seerr/adapter.server';
import * as tmdb from '../src/lib/providers/tmdb/connection.server';
import { TmdbAdapter } from '../src/lib/providers/tmdb/adapter.server';
import * as jellyfinAccounts from '../src/lib/providers/jellyfin/connection.server';
import { JellyfinAdapter } from '../src/lib/providers/jellyfin/adapter.server';
import { encryptCredential } from '../src/lib/server/security/credentials';
import * as transport from '../src/lib/server/security/provider-fetch';
import * as accounts from '../src/lib/providers/seerr/connection.server';
import { executeSeerrManagement, executeSeerrRequest } from '../src/lib/providers/seerr/requests.server';
import { askAhead } from '../src/lib/providers/seerr/follows.server';
import { searchableTopics } from '../src/lib/recommendations/generic.server';
import { visibleTitles } from '../src/lib/server/auth/home-limits.server';
import { managedNextRoute, managedRoute } from '../src/lib/server/auth/managed-library.server';
import { createFirstAdmin, createUser, updateMemberFeatures, type SessionUser } from '../src/lib/server/auth';
import { saveAdminAreas } from '../src/lib/server/auth/people.server';
import { getFeatureConfig } from '../src/lib/server/features';
import { refreshTasteCaches } from '../src/lib/social/taste-cache.server';
import { personTaste, suggested } from '../src/lib/social/taste-said.server';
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
  expect(features).toMatchObject({ newInterface: true, screen: true, requests: true, social: false, personalisation: true, parties: false, music: false, game: false });
  await updateMemberFeatures(boss, parent.id, { preferences: { newInterface: false } } as never);
  expect((await getFeatureConfig(child.id)).features.newInterface).toBe(false);
  await updateMemberFeatures(boss, parent.id, { preferences: { newInterface: true } } as never);
});

run('an admin with a home follows the shared interface permission and their own choice', async () => {
  const db = getSql();
  const [saved] = await db`select settings from users where id=${parent.id}`;
  try {
    await db`update users set role='admin', settings=settings #- '{featurePermissions,newInterface}' where id=${parent.id}`;
    for (const [grant, preference] of [[true, true], [false, true], [true, false]] as const) {
      await saveAdminAreas(boss, { features: { newInterface: grant } });
      await db`update users set settings=jsonb_set(settings, '{features,newInterface}', to_jsonb(${preference}::boolean)) where id=${parent.id}`;
      const on = grant && preference;
      const { features } = await getFeatureConfig(child.id);
      expect(features).toMatchObject({ newInterface: on, personalisation: on, social: false });
      const [sql] = await db`select coast_feature_enabled(${child.id}, 'newInterface') as ui,
        coast_feature_enabled(${child.id}, 'personalisation') as taste`;
      expect(sql).toEqual({ ui: on, taste: on });
    }
  } finally {
    await saveAdminAreas(boss, { features: { newInterface: true } });
    await db`update users set role='user', settings=${saved.settings}::jsonb where id=${parent.id}`;
  }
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

const lists = ['library?type=watch', 'library?type=watch&scope=all', 'library?view=overview', 'library?q=lantern', 'library/types', 'library/shelf?kind=movie', 'library/shelf?kind=show', 'library/shelf?kind=movie&kept=true', 'library/where?type=movie', 'library/where?type=show', 'library/people', 'library/people?order=last', 'library/recent', 'library/recent?type=watch', 'progress/experiment',
  'progress/experiment?tab=watching', 'progress/experiment?tab=later', 'search?q=lantern&scope=library', 'search?q=lantern&scope=all', 'search?q=forbidden&scope=all', 'search?q=mile', 'requests', 'requests/mine', 'requests/follows', 'requests/moving'];
run('no open address tells of a title that is not allowed', async () => {
  // Even what was asked for before the limit was set.
  await getDb().insert(s.mediaRequests).values({ userId: child.id, instanceId: seerr.id, mediaId: titles.fine!, seasons: [], homeWaits: true });
  const all = Object.values(titles).join(','), found: string[] = [], answers: Record<string, number> = {};
  for (const address of [...lists, `library/cards?ids=${all}`, `cards?ids=${all}`, `heroes?ids=${all}`, `playback/queued?ids=${all}`]) {
    const { status, text } = await call(child, 'GET', address);
    expect(managedNextRoute(`/api/v1/${address.split('?')[0]}`, 'GET'), address).toBe('api');
    answers[address] = status;
    if (text.includes(marker)) found.push(address);
  }
  expect(found).toEqual([]);
  expect(Object.entries(answers).filter(([, status]) => status !== 200)).toEqual([]);
  // Neither is a song its home doesn't share.
  const [song] = await getSql()<{ id: string }[]>`with work as (insert into works(category, kind) values ('music', 'track') returning id) select id from work`;
  await getSql()`insert into music_works(id, kind, title) values (${song!.id}, 'track', ${`${marker} song`})`;
  expect((await call(child, 'GET', `playback/queued?ids=${song!.id},${titles.kept}`)).json().map(({ id }: { id: string }) => id)).toEqual([titles.kept]);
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
  // What comes after what plays, to look at. Only its home changes what is there.
  expect([at(`/api/v1/playback/${id}/queue`), at(`/api/v1/playback/${id}/queue`, 'POST'), at('/api/v1/playback/queued', 'POST')].map(Boolean)).toEqual([true, false, false]);
  // A reload asks whether what was playing may go on.
  expect([at(`/api/v1/playback/${id}`), at(`/api/v1/playback/${id}`, 'POST'), at(`/api/v1/playback/${id}`, 'DELETE')].map(Boolean)).toEqual([true, false, false]);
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

/** Everything the owner of a home can give, each by a switch of its own. */
const every = { later: true, ratings: true, lists: true, trailers: true, taste: true, friends: true, discover: true, music: false, reading: false };
const giving = (parts: Partial<typeof every>) => limits({ policy: { jellyfin: {}, parts } });

run('a taste knows nothing of what is out of sight, also when it was rated before', async () => {
  await giving(every);
  await getSql()`insert into system_settings(key, value) values ('coast', '{"experimentalCardTasteScores":true}') on conflict (key) do update set value = system_settings.value || excluded.value`;
  const sql = getSql(), hidden = ['mature', 'unrated', 'elsewhere', 'outMature', 'outUnrated', 'unseen', 'strange'], shown = ['kept', 'fine'];
  // Everything out of sight shares a studio, a director, a theme and a genre with nothing in sight.
  for (const key of [...hidden, ...shown]) {
    const id = titles[key]!, out = hidden.includes(key);
    await sql`update media set poster_path = '/p.jpg', genres = ${sql.array([out ? 'Horror' : 'Drama', 'Family'], 'TEXT')}::text[] where id = ${id}`;
    await sql`insert into work_features(work_id, provider, features) values (${id}, 'tmdb', ${JSON.stringify({ tags: [{ id: out ? 'slasher' : 'space', name: out ? 'slasher' : 'space' }] })}::text::jsonb) on conflict do nothing`;
    await sql`update metadata_snapshots set raw = raw || ${JSON.stringify({ facts: { studios: [{ name: out ? `${marker} Pictures` : 'Open Pictures' }], credits: [{ id: '1', name: out ? `${marker} Director` : 'Open Director', role: 'Director' }] } })}::text::jsonb where media_id = ${id}`;
    await sql`insert into ratings(user_id, media_id, value) values (${child.id}, ${id}, 5) on conflict (user_id, media_id) do update set value = 5, updated_at = now()`;
  }
  const quiet = async (address: string) => { const { status, text, json } = await call(child, 'GET', address); expect([address, status, /Forbidden|horror|gore|slasher/i.test(text)], text).toEqual([address, 200, false]); return json(); };
  const page = await quiet('profile/taste');
  expect(JSON.stringify(page)).toContain('Open Pictures');
  for (const word of [marker, 'horror', 'slasher', 'pictures', 'director']) await quiet(`profile/taste/find?query=${word}`);
  // Turned down before there was a limit: kept, and not told.
  for (const key of ['mature', 'kept']) await sql`insert into not_interested(user_id, work_id) values (${child.id}, ${titles[key]!})`;
  expect((await quiet('profile/taste/not')).ids).toEqual([titles.kept]);
  await sql`delete from not_interested`;
  // Neither what goes with it nor why something suits them counts what they can't see.
  for (const key of [...hidden, ...shown]) await sql`insert into user_taste_scores(user_id, work_id, score, confidence, revision, breakdown) values (${child.id}, ${titles[key]!}, 90, 1, 'fixture', '{}') on conflict do nothing`;
  const family = async () => (await quiet(`profile/taste/less?workId=${titles.kept}`)).offers.find((one: { trait: string }) => one.trait === 'genre:family');
  await sql`delete from ratings where user_id = ${child.id} and media_id = ${titles.fine!}`;
  await sql`update tracking_state set watched = false, dropped = false where user_id = ${child.id}`;
  expect((await family()).gone).toBeLessThanOrEqual(1);
  const scores = await quiet(`profile/card-taste?ids=${[...hidden, ...shown].map((key) => titles[key]).join(',')}`);
  for (const key of hidden) expect([key, JSON.stringify(scores).includes(titles[key]!)]).toEqual([key, false]);
  for (const key of hidden) for (const [method, address, body] of [['GET', `profile/taste-match?workId=${titles[key]}`], ['GET', `profile/taste/less?workId=${titles[key]}`], ['POST', 'profile/taste/not', { workId: titles[key], on: true }], ['POST', 'profile/taste/title', { workId: titles[key], how: 2 }]] as const) expect([key, address, (await call(child, method, address, body)).status]).toEqual([key, address, 404]);
  // What a match was learned from is told in its parts, until any of it is out of sight.
  await sql`update tracking_state set watched = true, last_watched_at = now() where user_id = ${child.id}`;
  await refreshTasteCaches();
  const parts = async () => (await quiet(`profile/taste-match?workId=${titles.kept}&breakdown=true`)).match;
  const part = await parts();
  expect([part.score === null, part.signals]).toEqual([false, []]);
  // Discover is made from what they rated and like, so none of its rows is named after what they can't see, or is there for it.
  for (const address of ['discover/feed?category=screen&seed=a', 'discover/feed?category=screen&seed=b', 'discover?surface=watch', 'discover/recommendations?category=screen&kind=movie', 'discover/row?category=screen&genre=Family&reason=liked&kind=movie']) await quiet(address);
  // Warm a topic lookup before changing the limit. A shared catalogue cannot
  // supply any title or count that the current profile may no longer see.
  const slashers = async () => {
    const response = await call(child, 'GET', 'discover/row?category=screen&kind=movie&genre=Slashers');
    expect(response.status).toBe(200);
    return response.json();
  };
  expect(await slashers()).toMatchObject({ total: 0, items: [] });
  await quiet('library/shelf?kind=movie');
  // The limit goes up and down again, and what is told goes with it.
  await limits({ maximumRating: 18 });
  expect((await call(child, 'GET', 'profile/taste/find?query=forbidden')).text).toContain(`${marker} Pictures`);
  expect((await personTaste(child.id)).rated.map(({ id }) => id)).toContain(titles.mature!);
  expect((await slashers()).total).toBeGreaterThan(0);
  expect(await searchableTopics(child.id)).toContain('Slashers');
  await limits({ maximumRating: 12 });
  expect(await slashers()).toMatchObject({ total: 0, items: [] });
  expect(await searchableTopics(child.id)).not.toContain('Slashers');
  await quiet('profile/taste/find?query=forbidden');
  expect((await personTaste(child.id)).rated.map(({ id }) => id)).toEqual([titles.kept!]);
  // Learned from nothing but what they may see, all of it is told.
  await sql`create table seen_before as select * from tracking_state where user_id = ${child.id}`;
  for (const table of ['tracking_state', 'ratings']) await sql.unsafe(`delete from ${table} where user_id = '${child.id}' and media_id not in ('${titles.kept}', '${titles.fine}')`);
  for (const n of [1, 2, 3, 4, 5, 6]) {
    const [{ id }] = await sql<[{ id: string }]>`insert into media(kind, title, genres, release_date) values ('movie', ${`Plain ${n}`}, '{Drama,Family}', '2020-01-01') returning id`;
    await sql`insert into metadata_snapshots(media_id, provider, title, certificate, region, genres, raw) values (${id}, 'tmdb', 'Plain', 'PG', 'GB', '{Drama,Family}', '{"detailLoaded":true}')`;
    await sql`insert into work_features(work_id, provider, features) values (${id}, 'tmdb', '{"tags":[{"id":"space","name":"space"}]}')`;
    await sql`insert into ratings(user_id, media_id, value) values (${child.id}, ${id}, 5)`;
  }
  await refreshTasteCaches();
  expect((await parts()).signals.length).toBeGreaterThan(0);
  await sql`delete from tracking_state where user_id = ${child.id}`;
  await sql`insert into tracking_state select * from seen_before`;
  await sql`update tracking_state set watched = false where user_id = ${child.id}`;
  await sql`drop table seen_before`;
  await sql`delete from media where title like 'Plain %'`;
  await sql`delete from ratings where user_id = ${child.id}`;
});

run('each part a home gives is open with its switch, closed without, and all are on but Discover, Music and Reading', async () => {
  const id = crypto.randomUUID(), kept = titles.kept!;
  expect((await getFeatureConfig(child.id)).homeParts).toEqual({ ...every, discover: false });
  expect((await getFeatureConfig(parent.id)).homeParts).toBeUndefined();
  const asks: Record<Exclude<keyof typeof every, 'music' | 'reading'>, [string, string, object?][]> = {
    later: [['GET', 'lists/later'], ['GET', 'progress/experiment?view=watchlist'], ['GET', 'progress/experiment?view=favourites'], ['POST', 'tracking', { mediaId: kept, action: 'favourite', value: true }]],
    ratings: [['POST', 'ratings', { mediaId: kept, value: 4 }]],
    lists: [['GET', 'lists/rows'], ['GET', `lists/cards?ids=${id}`], ['GET', `collection/${kept}/lists`], ['POST', 'lists', { name: 'Mine' }]],
    trailers: [['GET', `media/${kept}/trailer`], ['GET', `media/${kept}/trailers`]],
    friends: [['GET', 'social/friends?state=accepted&home=true'], ['GET', 'social/friends?state=home'], ['GET', 'social/checkins']],
    taste: [['GET', 'profile/taste'], ['GET', 'profile/taste/answers'], ['GET', 'profile/taste/find?query=drama'], ['GET', 'profile/taste/not'], ['GET', `profile/taste/less?workId=${kept}`], ['GET', `profile/taste-match?workId=${kept}`], ['GET', `profile/card-taste?ids=${kept}`], ['POST', 'profile/taste', { trait: 'genre:drama', how: null }], ['POST', 'profile/taste/not', { workId: kept, on: false }], ['POST', 'profile/taste/title', { workId: kept, how: 1 }]],
    discover: [['GET', 'discover?surface=watch'], ['GET', 'discover/feed?category=screen'], ['GET', 'discover/recommendations?category=screen&kind=movie'], ['GET', 'discover/row?category=screen&genre=Drama&reason=liked&kind=movie'], ['GET', 'discover/browse?category=screen&variant=library&kind=movie']],
  };
  for (const part of Object.keys(asks) as (keyof typeof asks)[]) for (const on of [true, false]) {
    const parts = { ...every, [part]: on };
    await giving(parts);
    for (const [method, address, body] of asks[part]) {
      const path = `/api/v1/${address.split('?')[0]}`, open = address.startsWith('progress') || !!managedNextRoute(path, method, parts), { status, text } = await call(child, method, address, body);
      expect([part, on, address, open, status === 403], text).toEqual([part, on, address, on || address.startsWith('progress'), !on]);
      if (on) expect([address, status], text).toEqual([address, 200]);
    }
  }
  const at = (path: string, parts: Partial<typeof every>) => managedNextRoute(path, 'GET', { ...every, ...parts });
  expect([at('/lists', {}), at('/lists', { later: false }), at('/lists', { later: false, lists: false }), at('/discover', {}), at('/discover', { discover: false })]).toEqual(['page', 'page', undefined, 'page', undefined]);
  // And with all of them on, the rest of Coast is as closed as before.
  for (const path of ['/people', '/profile', '/worlds', '/genres', '/friends', '/planning']) expect([path, at(path, {})]).toEqual([path, undefined]);
  for (const path of ['lists/content', 'lists', 'social/popular', 'social/reactions', 'social/words', 'experiments/feed', 'for-you/plan', 'for-you/loved', `media/${id}/insights`, `media/${id}/gallery`]) expect([path, at(`/api/v1/${path}`, {})]).toEqual([path, undefined]);
  for (const path of ['tracking/bulk', 'history', 'social/reactions', 'social/words', 'social/recommend', `lists/${id}/playback`, `media/${id}/gallery`]) expect([path, managedNextRoute(`/api/v1/${path}`, 'POST', every)]).toEqual([path, undefined]);
});

run('of what is kept about a title a profile only keeps, likes, rates and lists what it may see', async () => {
  await giving(every);
  for (const key of ['mature', 'unrated', 'elsewhere', 'outMature', 'outUnrated', 'unseen', 'strange', 'outSeries']) {
    const mediaId = titles[key];
    for (const [address, body] of [['tracking', { mediaId, action: 'watchlist', value: true }], ['ratings', { mediaId, value: 3 }], ['lists', { name: 'No', mediaId }], ['lists', { name: 'No', mediaIds: [titles.kept, mediaId] }]] as const)
      expect([key, address, (await call(child, 'POST', address, body)).status]).toEqual([key, address, 404]);
    for (const address of [`media/${mediaId}/trailer`, `media/${mediaId}/trailers`, `trailer/${mediaId}`, `trailer/${mediaId}/picture`, `trailer/${mediaId}/crop`, `collection/${mediaId}/lists`]) expect([address, (await call(child, 'GET', address)).status]).toEqual([address, 404]);
  }
  for (const action of ['watched', 'unwatched', 'collection', 'progress']) expect([action, (await call(child, 'POST', 'tracking', { mediaId: titles.kept, action, value: true })).status]).toEqual([action, 403]);
  expect((await call(child, 'POST', 'tracking', { mediaId: titles.fine, action: 'watchlist', value: true })).status).toBe(200);
  expect(await getSql()`select value::float as value from ratings where user_id = ${child.id}`.then((all) => all.map((row: { value: number }) => row.value))).toHaveLength(1);
});

run('a list never says that something in it is out of sight, and keeps it', async () => {
  await giving(every);
  const { id } = (await call(child, 'POST', 'lists', { name: 'For Friday' })).json(), all = ['mature', 'kept', 'outUnrated', 'fine'];
  const theirs = (await call(parent, 'POST', 'lists', { name: `${marker} list` })).json().id;
  for (const [position, key] of all.entries()) await getSql()`insert into list_items(list_id, media_id, position) values (${id}, ${titles[key]!}, ${position})`;
  const entries = async () => (await getSql()<{ id: string; media: string }[]>`select id, media_id as media from list_items where list_id = ${id} order by position`);
  const before = await entries(), cards = `lists/cards?ids=${before.map((one) => one.id).join(',')}`;
  for (const address of ['lists/rows', `lists/${id}/whole`, cards, 'lists/later', `collection/${titles.kept}/lists`]) { const { status, text } = await call(child, 'GET', address); expect([address, status, text.includes(marker)], text).toEqual([address, 200, false]); }
  const whole = (await call(child, 'GET', `lists/${id}/whole`)).json();
  expect(whole.titles.map(({ work }: { work: string }) => work)).toEqual([titles.kept, titles.fine]);
  expect(whole.list.many).toBe(2);
  expect((await call(child, 'GET', 'lists/rows')).json().lists.find((one: { id: string }) => one.id === id).many).toBe(2);
  // Put in another order, what they can't see is still in it.
  const seen = whole.titles.map((one: { id: string }) => ({ id: one.id }));
  const sent = await call(child, 'POST', `lists/${id}/arrange`, { chapters: [], entries: seen.toReversed() });
  expect(sent.status, sent.text).toBe(200);
  const after = await entries();
  expect(after.map(({ media }) => media).sort()).toEqual(before.map(({ media }) => media).sort());
  expect(after.filter(({ media }) => media === titles.kept || media === titles.fine).map(({ media }) => media)).toEqual([titles.fine, titles.kept]);
  // Somebody else's list is not there.
  for (const [method, address, body] of [['GET', `lists/${theirs}/whole`], ['PATCH', `lists/${theirs}`, { name: 'Mine' }], ['POST', `lists/${theirs}/items`, { mediaId: titles.kept }]] as const) expect([address, (await call(child, method, address, body)).status]).toEqual([address, 404]);
  expect((await call(child, 'DELETE', `lists/${theirs}`, {})).status).toBeGreaterThanOrEqual(400);
  expect((await call(parent, 'GET', `lists/${theirs}/whole`)).status).toBe(200);
  expect((await call(child, 'PATCH', `lists/${id}`, { name: 'For Saturday' })).status).toBe(200);
  expect((await call(child, 'DELETE', `lists/${id}`, {})).status).toBe(200);
});

run('Discover has only what is allowed, with every row there is', async () => {
  await giving(every);
  await getSql()`update metadata_snapshots set genres = '{Drama}'`;
  await getDb().insert(s.providerInstances).values({ provider: 'tmdb', name: 'Fixture', baseUrl: 'https://fixture.invalid', credentials: 'fixture' });
  const known: Record<string, string | null> = { 880001: 'PG', 880002: '18', 880003: '' };
  const fake = spyOn(tmdb, 'getTmdb').mockResolvedValue(new TmdbAdapter(async (path) => {
    const id = /\/3\/(?:movie|tv)\/(\d+)/.exec(path)?.[1], name = (one: string) => `${known[one] === 'PG' ? 'Open' : marker} beacon ${one}`;
    if (id && id in known) return { id: Number(id), title: name(id), name: name(id), release_date: '2020-01-01', first_air_date: '2020-01-01', genres: [{ id: 18, name: 'Drama' }], release_dates: { results: [{ iso_3166_1: 'GB', release_dates: [{ certification: known[id], type: 3, release_date: '2020-01-01' }] }] }, content_ratings: { results: [{ iso_3166_1: 'GB', rating: known[id] }] } };
    if (path.includes('/genre/')) return { genres: [{ id: 18, name: 'Drama' }] };
    return { page: 1, total_pages: 1, total_results: 3, results: Object.keys(known).map((one) => ({ id: Number(one), title: name(one), name: name(one), release_date: '2020-01-01', first_air_date: '2020-01-01', genre_ids: [18], popularity: 90, vote_average: 8, vote_count: 900, poster_path: '/a.jpg', backdrop_path: '/b.jpg' })) };
  }) as never);
  try {
    const found: string[] = [], filled: string[] = [];
    for (const address of ['discover?surface=watch', 'discover?surface=watch&section=recent', 'discover/feed?category=screen&seed=a', ...['movie', 'show'].flatMap((kind) => [`discover/recommendations?category=screen&kind=${kind}&seed=a`, `discover/recommendations?category=screen&kind=${kind}&available=true&seed=a`, `discover/row?category=screen&kind=${kind}&genre=Drama&reason=liked&seed=a`,
      ...['library', 'provider-popular', 'provider-rated', 'provider-genre&genre=drama', 'upcoming', 'provider-upcoming'].map((variant) => `discover/browse?category=screen&kind=${kind}&variant=${variant}&seed=a`)])]) {
      const { status, text } = await call(child, 'GET', address);
      // A row that isn't there for anyone says so.
      expect([address, status < 500], text).toEqual([address, true]);
      if (text.includes(marker)) found.push(address);
      if (/Open beacon|Quiet Lantern|Lantern Bay|Lantern Road/.test(text)) filled.push(address);
    }
    expect(found).toEqual([]);
    expect(filled.length).toBeGreaterThan(10);
  } finally { fake.mockRestore(); await getDb().delete(s.providerInstances).where(eq(s.providerInstances.provider, 'tmdb')); }
});

run('a taste goes with the switch and with the owner, the same in the database', async () => {
  const both = async () => [(await getFeatureConfig(child.id)).features.personalisation, (await getSql()<{ on: boolean }[]>`select coast_feature_enabled(${child.id}, 'personalisation') as on`)[0]!.on, (await getFeatureConfig(child.id)).homeParts?.taste];
  const cards = async () => [(await getFeatureConfig(child.id)).features.cardTasteScores, (await getSql()<{ on: boolean }[]>`select coast_feature_enabled(${child.id}, 'cardTasteScores') as on`)[0]!.on];
  await limits({ policy: { jellyfin: {} } });
  expect([await both(), await cards()]).toEqual([[true, true, true], [true, true]]);
  await giving({ ...every, taste: false });
  expect([await both(), await cards()]).toEqual([[false, false, false], [false, false]]);
  // Nothing they turned down stays away once there is no way to take it back.
  await getSql()`insert into not_interested(user_id, work_id) values (${child.id}, ${titles.kept!})`;
  expect(await suggested(child.id, [{ id: titles.kept! }])).toHaveLength(1);
  await giving(every);
  expect(await suggested(child.id, [{ id: titles.kept! }])).toEqual([]);
  await getSql()`delete from not_interested`;
  await updateMemberFeatures(boss, parent.id, { preferences: { personalisation: false } } as never);
  expect(await both()).toEqual([false, false, false]);
  await updateMemberFeatures(boss, parent.id, { preferences: { personalisation: true, newInterface: false } } as never);
  expect((await both()).slice(0, 2)).toEqual([false, false]);
  await updateMemberFeatures(boss, parent.id, { preferences: { newInterface: true } } as never);
  // An account that only has the library is no home profile, and stays without.
  const [plain] = await getDb().insert(s.users).values({ username: 'home-plain', passwordHash: 'x', accessDefaults: { libraryOnly: true } } as never).returning();
  expect([(await getFeatureConfig(plain!.id)).features.personalisation, (await getSql()<{ on: boolean }[]>`select coast_feature_enabled(${plain!.id}, 'personalisation') as on`)[0]!.on]).toEqual([false, false]);
  await getDb().delete(s.users).where(eq(s.users.id, plain!.id));
});

run('a profile is friends with the people of its home and nobody else', async () => {
  await updateMemberFeatures(boss, parent.id, { permissions: { social: true, presence: true }, preferences: { social: true, presence: true } } as never);
  await giving(every);
  const near = async (who: SessionUser) => (await call(who, 'GET', 'social/friends?state=home')).json() as { userId: string; name: string }[], of = async (who: SessionUser, state: string, home = true) => (await call(who, 'GET', `social/friends?state=${state}${home ? '&home=true' : ''}`)).json() as { id: string; userId: string; username: string; home?: boolean; page?: string | null }[];
  const befriend = async () => { const sent = await call(child, 'POST', 'social/friends', { userId: parent.id }); expect(sent.status, sent.text).toBe(200); const [one] = await of(parent, 'pending'); expect((await call(parent, 'POST', `social/friends/${one!.id}`, { action: 'accept' })).status).toBe(200); return one!.id; };
  expect([(await near(child)).map(({ userId }) => userId), (await near(parent)).map(({ name }) => name), await near(boss)]).toEqual([[parent.id], ['Robin'], []]);
  // Nobody outside, by neither name nor id, and nobody outside finds them.
  for (const body of [{ userId: boss.id }, { username: 'home-boss' }, { username: 'home-parent' }]) expect((await call(child, 'POST', 'social/friends', body)).status).toBeGreaterThanOrEqual(400);
  for (const body of [{ userId: child.id }, { username: child.username }]) expect((await call(boss, 'POST', 'social/friends', body)).status).toBe(404);
  const id = await befriend();
  // The owner can open its page. It can't open theirs, which is that of an account.
  for (const [who, name, page] of [[child, 'home-parent', null], [parent, 'Robin', child.username]] as const) expect((await of(who, 'accepted')).map(({ username, home, page }) => [username, home, page])).toEqual([[name, true, page]]);
  expect([await near(child), await near(parent)]).toEqual([[], []]);
  // Classic Coast, and whatever is made for friends with an account, doesn't know them.
  expect(await of(parent, 'accepted', false)).toEqual([]);
  expect((await call(parent, 'GET', 'social/friends?state=all')).text).not.toMatch(/Robin|home-child/);
  // What the owner has on is only told when the profile may see it.
  for (const [key, told] of [['kept', true], ['mature', false]] as const) {
    const sent = await call(parent, 'POST', 'social/checkins', { workId: titles[key] });
    expect(sent.status, sent.text).toBe(200);
    const said = await call(child, 'GET', 'social/checkins');
    expect([key, said.text.includes('Quiet Lantern'), said.text.includes(marker)], said.text).toEqual([key, told, false]);
    expect((await call(parent, 'POST', `social/checkins/${sent.json().id}`, { action: 'cancel' })).status).toBe(200);
  }
  // Switched off, there is nobody, for either of them. On again they still are.
  await giving({ ...every, friends: false });
  expect((await of(parent, 'accepted')).length + (await near(parent)).length).toBe(0);
  await giving(every);
  expect(await of(parent, 'accepted')).toHaveLength(1);
  // The same when the owner has no friends of their own.
  await updateMemberFeatures(boss, parent.id, { preferences: { social: false } } as never);
  expect((await getFeatureConfig(child.id)).homeParts!.friends).toBe(false);
  await updateMemberFeatures(boss, parent.id, { preferences: { social: true } } as never);
  expect((await call(child, 'POST', `social/friends/${id}`, { action: 'remove' })).status).toBe(200);
  expect(await of(parent, 'accepted')).toEqual([]);
});

run('the page of a profile is for itself, whoever has the home and its friends in it, and never tells of what is out of sight', async () => {
  await updateMemberFeatures(boss, parent.id, { permissions: { social: true, presence: true }, preferences: { social: false, presence: true } } as never);
  await updateMemberFeatures(boss, boss.id, { permissions: { social: true }, preferences: { social: true } } as never).catch(() => {});
  await giving(every);
  const sql = getSql(), name = child.username, db = getDb();
  const [user] = await db.insert(s.users).values({ username: 'home-sibling', settings: { profile: { displayName: 'Kim' }, featurePermissions: { requests: true } }, accessDefaults: { libraryOnly: true } } as never).returning();
  const sibling = { id: user!.id, username: user!.username, email: null, role: 'user', owner: false, settings: user!.settings, access: { libraryOnly: true } } as never as SessionUser;
  await db.insert(s.homeProfiles).values({ ownerId: parent.id, memberId: sibling.id, libraries: [], maximumRating: 0, hideUnrated: true, policy: { jellyfin: {} } });
  const befriend = (one: string, two: string) => sql`insert into friendships(user_a, user_b, requested_by, state) values (least(${one}::uuid, ${two}::uuid), greatest(${one}::uuid, ${two}::uuid), ${one}, 'accepted')`;
  // Everything once seen, given stars and liked, whether or not it may be seen now. The hidden ones have the most stars.
  for (const [key, id] of Object.entries(titles)) {
    await sql`insert into ratings(user_id, media_id, value) values (${child.id}, ${id}, ${['kept', 'fine', 'series'].includes(key) ? 4 : 5}) on conflict (user_id, media_id) do update set value = excluded.value`;
    await sql`update tracking_state set favourite = true, watched = ${!['series', 'outSeries'].includes(key)}, paused = ${key === 'mature' || key === 'fine'} where user_id = ${child.id} and media_id = ${id}`;
    if (!['series', 'outSeries'].includes(key)) for (const day of [1, 2, 3, 4, 5]) await db.insert(s.trackingEvents).values({ userId: child.id, mediaId: id, action: 'watch', source: 'coast', rewatch: true, applied: true, occurredAt: new Date(`2025-03-0${day}T19:00:00Z`), occurredAtKnown: true, idempotencyKey: crypto.randomUUID() } as never);
  }
  const reads = ['profile/top', 'profile/rows', 'profile/lately', 'profile/kept', ...['', '&view=continue', '&view=paused', '&view=finished', '&view=watchlist', '&view=favourites'].map((view) => `progress/experiment?segments=true${view}`)];
  const at = (address: string, whose = name) => `${address}${address.includes('?') ? '&' : '?'}username=${encodeURIComponent(whose)}`;
  const answers = (who: SessionUser) => Promise.all(reads.map(async (address) => { const { status, text } = await call(who, 'GET', at(address)); return { address, status, text }; }));
  const refused = async (who: SessionUser) => { for (const { address, status, text } of await answers(who)) { expect([address, status >= 400], text).toEqual([address, true]); expect(text).not.toMatch(/Robin|Lantern|Forbidden/); } };

  // Itself.
  const parts = (await getFeatureConfig(child.id)).homeParts!, open = (address: string, method = 'GET') => managedNextRoute(address, method, parts);
  expect([open(`/profile/${name}`), open('/profile/x/y'), open('/api/v1/profile/top'), open('/api/v1/profile', 'POST'), open('/api/v1/profile/history'), open('/api/v1/profile/ask', 'POST')]).toEqual(['page', undefined, 'api', 'api', undefined, undefined]);
  for (const { address, status, text } of await answers(child)) expect([address, status, text.includes(marker)], text).toEqual([address, 200, false]);
  const own = (await call(child, 'GET', at('profile/top'))).json();
  expect(own).toMatchObject({ name: 'Robin', home: true, mine: true, canCompare: false });
  expect(own.friends).toBeUndefined();
  expect(own.favourites.map(({ id }: { id: string }) => id).sort()).toEqual([titles.kept, titles.fine, titles.series].sort());
  expect((await call(child, 'GET', at('profile/lately'))).text).toContain('Quiet Lantern');
  expect((await call(child, 'GET', at('progress/experiment?view=paused'))).json()).toMatchObject({ total: 1, items: [{ id: titles.fine }] });
  // It sets the top, from what it may see, and nothing else that goes to the same address.
  const top = { action: 'top', as: 'picture', since: false, friends: true, now: true };
  expect((await call(child, 'POST', 'profile', { ...top, mediaId: titles.kept, bio: 'Lantern fan' })).status).toBe(200);
  expect((await call(child, 'POST', 'profile', { ...top, mediaId: titles.mature })).status).toBe(404);
  expect((await call(child, 'POST', 'profile', { action: 'display-name', displayName: 'Boss' })).status).toBe(403);
  expect((await call(child, 'GET', at('profile/top'))).json()).toMatchObject({ story: 'Lantern fan', picture: { id: titles.kept } });
  // A profile doesn't open the page of an account, not even of its own home.
  for (const address of reads) expect([address, (await call(child, 'GET', at(address, 'home-parent'))).status]).toEqual([address, 404]);

  // Whoever has the home, without being friends and without Social. They may see the hidden titles themselves, but not here.
  for (const { address, status, text } of await answers(parent)) expect([address, status, text.includes(marker)], text).toEqual([address, 200, false]);
  const theirs = (await call(parent, 'GET', at('profile/top'))).json();
  expect(theirs).toMatchObject({ name: 'Robin', home: true, mine: false, friend: false, picture: { id: titles.kept } });
  expect([theirs.edit, theirs.friends]).toEqual([undefined, undefined]);
  for (const address of ['profile/history', 'progress', 'collection', 'profile/section?section=favourites']) expect([address, (await call(parent, 'GET', at(address))).status]).toEqual([address, 404]);

  // Nobody outside the home, not even an admin, and not when a friendship was left in the database.
  await refused(boss);
  await befriend(boss.id, child.id);
  await refused(boss);
  await sql`delete from friendships where ${child.id} in (user_a, user_b)`;

  // Another profile in the home only as a friend, and then only what it may see itself.
  await updateMemberFeatures(boss, parent.id, { preferences: { social: true } } as never);
  await refused(sibling);
  await befriend(sibling.id, child.id);
  expect((await call(sibling, 'GET', at('profile/top'))).json()).toMatchObject({ name: 'Robin', friend: true, favourites: [] });
  for (const address of ['profile/rows', 'profile/lately', 'profile/kept']) expect((await call(sibling, 'GET', at(address))).text).not.toMatch(/Lantern|Forbidden/);
  expect((await call(sibling, 'GET', at('progress/experiment?segments=true'))).status).toBe(404);
  await db.update(s.homeProfiles).set({ maximumRating: 12 }).where(eq(s.homeProfiles.memberId, sibling.id));
  // One is in no library, the other in one Kim doesn't get.
  const near = await call(sibling, 'GET', at('profile/top'));
  expect([near.text.includes('Lantern Bay'), near.text.includes('Quiet Lantern'), near.text.includes(marker)]).toEqual([true, false, false]);
  expect((await call(sibling, 'GET', 'social/friends?state=accepted&home=true')).json()).toMatchObject([{ username: 'Robin', page: name }]);
  // Without friends at home that is over at once.
  await giving({ ...every, friends: false });
  await refused(sibling);

  // What its home left out is not on it for anyone.
  await giving({ ...every, later: false, ratings: false });
  for (const who of [child, parent]) {
    const { favourites, picture } = (await call(who, 'GET', at('profile/top'))).json();
    expect([favourites, picture]).toEqual([[], undefined]);
    const did = (await call(who, 'GET', at('profile/lately'))).json().items as { captionActivity: { kind: string } }[];
    expect([did.length > 0, did.some(({ captionActivity: { kind } }) => ['rating', 'favourite', 'watchlist'].includes(kind))]).toEqual([true, false]);
    expect((await call(who, 'GET', at('progress/experiment?segments=true'))).json().availableViews).not.toContain('watchlist');
    expect((await call(who, 'GET', at('progress/experiment?view=favourites'))).text).not.toContain('Lantern');
  }
  // Outside its hours nobody knows what it may see, so the page rests.
  await limits({ policy: { jellyfin: { AccessSchedules: [{ DayOfWeek: 'Everyday', StartHour: 0, EndHour: 0 }] }, jellyfinTimeZone: 'UTC', parts: every } });
  for (const who of [child, parent]) {
    expect((await call(who, 'GET', at('profile/top'))).json()).toEqual({ username: name, closed: true, resting: 'Robin' });
    for (const address of reads.slice(1)) expect([address, (await call(who, 'GET', at(address))).status >= 400]).toEqual([address, true]);
  }
  await sql`delete from users where id = ${sibling.id}`;
  await sql`delete from tracking_events where user_id = ${child.id}`; await sql`delete from ratings where user_id = ${child.id}`;
  await sql`update tracking_state set favourite = false, watched = false, paused = false where user_id = ${child.id}`;
});

run('songs, books and comics only come with their switch, and only as far as the owner has them', async () => {
  const sql = getSql(), own = connections[`${child.id}:jellyfin`]!, theirs = connections[`${parent.id}:jellyfin`]!, on = { music: true, book: true, comic: true, reader: true };
  const kinds = { artist: 'music', album: 'music', track: 'music', book: 'book', comic: 'comic' } as const, ids: Record<string, string> = {}, items: Record<string, string> = {};
  /** `who`: whose library it is in. */
  const make = async (key: string, kind: keyof typeof kinds, title: string, who: SessionUser[]) => {
    const [work] = await sql<{ id: string }[]>`insert into works(category, kind) values (${kinds[kind]}, ${kind}) returning id`, id = ids[key] = work!.id;
    if (kinds[kind] === 'music') await sql`insert into music_works(id, kind, title, artist_names) values (${id}, ${kind}, ${title}, '{Robin Sings}')`;
    else await sql`insert into reading_works(id, provider, external_id, kind, title, source_url) values (${id}, 'openlibrary', ${`OL${Object.keys(ids).length}W`}, ${kind}, ${title}, 'https://fixture.invalid')`;
    if (!who.length) return;
    const [item] = await sql<{ id: string }[]>`insert into provider_items(instance_id, external_id, kind, media_id) values (${jellyfin}, ${crypto.randomUUID().replaceAll('-', '')}, ${kind}, ${id}) returning id`;
    items[key] = item!.id;
    for (const one of who) await sql`insert into availability(user_id, connection_id, provider_item_id, media_id, state) values (${one.id}, ${(one === child ? own : theirs).id}, ${item!.id}, ${id}, 'available')`;
  };
  await make('singer', 'artist', 'Robin Sings', []);
  await make('stranger', 'artist', `${marker} singer`, []);
  await make('record', 'album', 'Lantern Songs', [parent, child]);
  await make('song', 'track', 'Lantern Song', [parent, child]);
  // In the profile's own account in Jellyfin, but not in its owner's.
  await make('strangeSong', 'track', `${marker} song of lanterns`, [child]);
  await make('novel', 'book', 'Lantern Novel', [parent, child]);
  await make('strangeNovel', 'book', `${marker} lantern novel`, [child]);
  await make('ownersNovel', 'book', `${marker} lantern diary`, [parent]);
  await make('strip', 'comic', 'Lantern Strip', [parent, child]);
  await make('strangeStrip', 'comic', `${marker} lantern strip`, []);
  // One series with an issue of theirs and one that isn't, and one with nothing of theirs at all.
  for (const [number, title, members] of [[1, 'Lantern Strips', ['strangeStrip', 'strip']], [2, `${marker} lantern strips`, ['strangeStrip']]] as const) {
    const [group] = await sql<{ id: string }[]>`insert into reading_groups(provider, external_id, kind, title) values ('comic-vine', ${`4050-${number}`}, 'comic', ${title}) returning id`;
    for (const [position, key] of members.entries()) await sql`insert into reading_group_members(group_id, work_id, position) values (${group!.id}, ${ids[key]!}, ${String(position + 1)})`;
  }
  await make('told', 'book', 'Lantern Told', []);
  for (const [index, key] of ['song', 'strangeSong'].entries()) await sql`insert into media_relationships(parent_id, child_id, kind, position) values (${ids.record!}, ${ids[key]!}, 'contains', ${10001 + index})`;
  for (const [work, artist, role] of [['record', 'singer', 'album-artist'], ['song', 'singer', 'artist'], ['strangeSong', 'stranger', 'artist']] as const) await sql`insert into music_credits(work_id, artist_id, role) values (${ids[work]!}, ${ids[artist]!}, ${role})`;
  const heard: Record<string, string> = {};
  for (const [key, title, work, who] of [['told', 'Lantern Told', ids.told, [parent, child]], ['alone', 'Lantern Tale', null, [parent, child]], ['strange', `${marker} lantern tale`, null, [child]]] as const) {
    const [book] = await sql<{ id: string }[]>`insert into audiobooks(instance_id, key, title, seconds, work_id) values (${jellyfin}, ${key}, ${title}, 60, ${work ?? null}) returning id`;
    heard[key] = book!.id;
    for (const one of who) await sql`insert into audiobook_access(connection_id, audiobook_id, user_id) values (${(one === child ? own : theirs).id}, ${book!.id}, ${one.id})`;
  }
  const may = ['singer', 'record', 'song'], reads = ['novel', 'strip', 'told'], asked = Object.values(ids), named = (found: string[]) => Object.keys(ids).filter((key) => found.includes(ids[key]!));
  const seen = async () => named(await visibleTitles(child.id, asked));
  const asSet = async () => named(Array.from(await sql<{ id: string }[]>`select coast_home_library(${child.id}) as id`, ({ id }) => id));
  const addresses = { music: ['music/rows', 'music/queue', `music/${ids.record}/page`, `music/${ids.singer}/page`, `music/${ids.record}/queue`, `music/artists/${ids.singer}/queue`, `music/${ids.song}/lyrics`],
    reading: [`reading/${ids.novel}`, `reading/${ids.novel}/run`, `audiobooks/of/${ids.told}`, `audiobooks/${heard.told}`, `audiobooks/${heard.alone}`] };
  const closed = async (part: keyof typeof addresses) => { for (const address of addresses[part]) expect([address, managedNextRoute(`/api/v1/${address}`, 'GET', (await getFeatureConfig(child.id)).homeParts), (await call(child, 'GET', address)).status]).toEqual([address, undefined, 403]); };

  // The owner has it, and no switch was touched: nothing is there.
  await updateMemberFeatures(boss, parent.id, { permissions: on, preferences: on } as never);
  await giving({}); await sql`update users set settings = jsonb_set(settings, '{featurePermissions}', '{"requests":true,"music":true,"book":true,"comic":true}') where id = ${child.id}`;
  const before = await getFeatureConfig(child.id);
  expect([before.homeParts!.music, before.homeParts!.reading, before.features.music, before.features.book, before.features.comic, before.features.reader]).toEqual([false, false, false, false, false, false]);
  expect([await seen(), await asSet()]).toEqual([[], []]);
  await closed('music'); await closed('reading');
  expect((await call(child, 'POST', `reading/${ids.novel}/session`, { source: 'linked' })).status).toBeGreaterThanOrEqual(403);

  // One switch opens only its own.
  await giving({ music: true });
  expect([await seen(), await asSet()]).toEqual([may, may]);
  await closed('reading');
  await giving({ reading: true });
  expect([await seen(), await asSet()]).toEqual([reads, reads]);
  await closed('music');

  // With both on, no address tells of what the owner doesn't have. The age limit has no say.
  await giving({ music: true, reading: true }); await limits({ maximumRating: 0 });
  expect([await seen(), await asSet()]).toEqual([[...may, ...reads].sort((a, b) => Object.keys(ids).indexOf(a) - Object.keys(ids).indexOf(b)), await seen()]);
  const lists = [...addresses.music.filter((address) => !address.endsWith('/lyrics')), ...addresses.reading, 'library/works?type=music&part=album', 'library/works?type=music&part=track', 'library/works?type=music&part=artist', 'library/works?type=book', 'library/works?type=comic',
    `library/work-cards?ids=${[...asked, ...Object.values(heard)].join(',')}`, 'library?surface=read&selection=all&kind=book&scope=available&sort=added&page=1', 'library?surface=read&kind=all&scope=all', 'library?surface=read&kind=series&scope=all', 'library?surface=read&kind=series&scope=available', 'search?q=lantern&scope=library', 'search?q=lantern&scope=all', 'search?q=forbidden&scope=all', 'library/recent', 'library/types'];
  const filled: string[] = [];
  for (const address of lists) {
    const { status, text } = await call(child, 'GET', address);
    expect([address, status, text.includes(marker), Object.keys(ids).filter((key) => ids[key] && /^(strange|owners)/.test(key) && !address.includes(ids[key]!) && text.includes(ids[key]!)), text.includes(heard.strange!)], text).toEqual([address, 200, false, [], false]);
    if (/Lantern (?:Song|Novel|Strip|T)/.test(text)) filled.push(address);
  }
  expect(filled).toContain('search?q=lantern&scope=library');
  expect((await call(child, 'GET', `music/${ids.record}/page`)).json().songs.map(({ id }: { id: string }) => id)).toEqual([ids.song]);
  expect((await call(child, 'GET', `music/${ids.record}/queue`)).json().items.map(({ id }: { id: string }) => id)).toEqual([ids.song]);
  const cards = (await call(child, 'GET', `library/work-cards?ids=${[...asked, ...Object.values(heard)].join(',')}`)).json().items as { id: string; workId?: string }[];
  expect(cards.map(({ id, workId }) => workId ?? id).sort()).toEqual([...[...may, ...reads].map((key) => ids[key]!), heard.told!, heard.alone!].sort());
  for (const address of [`music/${ids.strangeSong}/page`, `music/${ids.strangeSong}/queue`, `music/${ids.strangeSong}/lyrics`, `music/artists/${ids.stranger}/queue`, `reading/${ids.strangeNovel}`, `reading/${ids.strangeNovel}/run`, `reading/${ids.ownersNovel}`, `reading/${ids.ownersNovel}/credits`, `audiobooks/${heard.strange}`, `audiobooks/${heard.strange}/cover`, `audiobooks/${heard.strange}/files/0`])
    expect([address, (await call(child, 'GET', address)).status]).toEqual([address, 404]);
  for (const key of ['strangeNovel', 'ownersNovel']) expect([key, (await call(child, 'POST', `reading/${ids[key]}/session`, { source: 'linked' })).status]).toEqual([key, 404]);
  expect((await call(child, 'POST', `audiobooks/${heard.strange}/place`, { seconds: 5 })).status).toBe(404);
  const plays = async (key: string) => (await sql<{ yes: boolean }[]>`select coast_home_item_allowed(${child.id}, ${own.id}, ${items[key]!}, null) as yes`)[0]!.yes;
  expect(await Promise.all(['song', 'strangeSong', 'novel', 'strangeNovel', 'strip'].map(plays))).toEqual([true, false, true, false, true]);
  for (const scope of ['all', 'available']) expect((await call(child, 'GET', `library?surface=read&kind=series&scope=${scope}`)).json()).toMatchObject({ total: 1, items: [{ title: 'Lantern Strips', captionSubtitle: '1 issues' }] });
  // Its own account in Jellyfin may still have what the owner lost. Neither a name nor a picture of that comes through.
  const files = Object.fromEntries((await sql<{ id: string; external_id: string }[]>`select id, external_id from provider_items where instance_id = ${jellyfin}`).map((item) => [item.id, item.external_id])), looked: string[] = [];
  const [instance] = await getDb().select().from(s.providerInstances).where(eq(s.providerInstances.id, jellyfin));
  const fake = spyOn(jellyfinAccounts, 'getJellyfin').mockResolvedValue({ instance, connection: own, adapter: {
    musicLibrary: async () => ({ total: 2, items: [['song', 'Lantern Song'], ['strangeSong', `${marker} song of lanterns`]].map(([key, title]) => ({ id: files[items[key!]!], kind: 'track', title, artists: [], albumArtists: [], artistNames: ['Robin Sings'], genres: [], externalIds: {}, favourite: false })) }),
    musicItem: async (_: string, id: string) => { looked.push(id); throw new Error('Looked at in Jellyfin'); },
  } } as never);
  try {
    for (const address of ['library?preview=true&surface=listen&selection=track', 'library?surface=listen&kind=track']) {
      const { status, text } = await call(child, 'GET', address);
      expect([address, status, text.includes('Lantern Song'), text.includes(marker)], text).toEqual([address, 200, true, false]);
    }
    expect((await call(child, 'GET', `providers/${own.id}/music/${files[items.strangeSong!]}/artwork`)).status).toBe(404);
    expect(looked).toEqual([]);
    await call(child, 'GET', `providers/${own.id}/music/${files[items.song!]}/artwork`);
    expect(looked).toEqual([files[items.song!]!]);
  } finally { fake.mockRestore(); }
  // A book is fetched with the server's key when its account can't download, only for the book that is open, and not a moment after the owner lost it.
  const secret = async (value: object) => encryptCredential(JSON.stringify(value)), book = files[items.novel!]!, policy = { IsDisabled: false, EnableMediaPlayback: true, EnableContentDownloading: false };
  const keyed = { ...instance!, credentials: await secret({ apiKey: 'server-key' }), settings: { ...instance!.settings, managementKeyGeneration: crypto.randomUUID() } }, fetched: string[] = [];
  const stands = new JellyfinAdapter(async (path) => path === '/Users/Me' ? { Id: own.externalUserId, ServerId: instance!.serverIdentity, Policy: policy } : { Id: book, Type: 'Book', Name: 'Lantern Novel', Path: '/private/novel.pdf', Etag: 'v1', ProviderIds: {} }, child.id, 'own-token');
  const reader = spyOn(jellyfinAccounts, 'getJellyfin').mockResolvedValue({ instance: keyed, connection: { ...own, credentials: await secret({ accessToken: 'own-token' }) }, adapter: stands } as never);
  const transfer = spyOn(transport, 'secureProviderFetch').mockImplementation(async (_config, path, init) => { fetched.push(`${path} ${/(server-key|own-token)/.exec(new Headers(init?.headers).get('authorization') ?? '')?.[0]}`); return new Response('%PDF'); });
  try {
    const opened = await call(child, 'POST', `reading/${ids.novel}/session`, { source: 'linked' }), file = `reading/sessions/${opened.json().id}/file`;
    expect([opened.status, opened.text.includes('server-key'), opened.text.includes('/private/')], opened.text).toEqual([200, false, false]);
    const got = await call(child, 'GET', file);
    expect([got.status, got.text, fetched]).toEqual([200, '%PDF', [`/Items/${book}/Download server-key`]]);
    policy.EnableContentDownloading = true; await call(child, 'GET', file);
    expect(fetched[1]).toBe(`/Items/${book}/Download own-token`);
    policy.EnableContentDownloading = false; policy.EnableMediaPlayback = false;
    expect((await call(child, 'GET', file)).status).toBe(403);
    policy.EnableMediaPlayback = true;
    expect((await call(parent, 'GET', file)).status).toBe(410);
    await sql`update availability set state = 'unavailable' where user_id = ${parent.id} and provider_item_id = ${items.novel!}`;
    expect((await call(child, 'GET', file)).status).toBeGreaterThanOrEqual(400);
    await sql`update availability set state = 'available' where user_id = ${parent.id} and provider_item_id = ${items.novel!}`;
    await giving({ music: true });
    expect((await call(child, 'GET', file)).status).toBeGreaterThanOrEqual(400);
    await giving({ music: true, reading: true });
    expect(fetched).toHaveLength(2);
  } finally { reader.mockRestore(); transfer.mockRestore(); }
  // The rest of it stays closed: marking, history, logging, and making a change on the server.
  const parts = (await getFeatureConfig(child.id)).homeParts;
  for (const [method, path] of [['POST', `music/${ids.song}/log`], ['GET', `music/${ids.song}/history`], ['GET', 'music/queue/picker'], ['POST', `reading/${ids.novel}/progress`], ['GET', `reading/${ids.novel}/history`], ['POST', `providers/${own.id}/music/${'a'.repeat(32)}/favourite`], ['GET', `providers/${own.id}/music`], ['POST', `audiobooks/${heard.told}/book`], ['GET', 'audiobooks/like']] as const)
    expect([path, managedNextRoute(`/api/v1/${path}`, method, parts) ?? managedRoute(`/api/v1/${path}`, method)]).toEqual([path, false]);

  // Discover stays with movies and shows, and so do the genres it offers.
  await giving({ music: true, reading: true, discover: true });
  for (const address of ['discover?surface=read', 'discover?surface=listen', 'discover/feed?category=music', 'discover/browse?category=reading&variant=library&kind=book', 'discover/recommendations?category=music&kind=album']) expect([address, (await call(child, 'GET', address)).status]).toEqual([address, 404]);
  expect((await call(child, 'GET', 'discover/feed?category=screen')).status).toBe(200);

  // What the owner loses the profile loses, at once.
  await sql`update availability set state = 'unavailable' where user_id = ${parent.id} and provider_item_id = ${items.song!}`;
  expect(await seen()).toEqual(['singer', 'record', ...reads].sort((a, b) => Object.keys(ids).indexOf(a) - Object.keys(ids).indexOf(b)));
  await sql`update audiobook_access set verified_at = now() - interval '25 hours' where user_id = ${parent.id}`;
  expect(await seen()).not.toContain('told');
  await sql`delete from audiobook_access where user_id = ${parent.id}`;
  expect(await seen()).not.toContain('told');
  await updateMemberFeatures(boss, parent.id, { preferences: { book: false } } as never);
  expect(await seen()).toEqual(['singer', 'record', 'strip']);
  await updateMemberFeatures(boss, parent.id, { preferences: { music: false, comic: false } } as never);
  expect([await seen(), (await getFeatureConfig(child.id)).homeParts!.music, (await getFeatureConfig(child.id)).homeParts!.reading]).toEqual([[], false, false]);
  await sql`delete from works where id = any(${sql.array(asked, 'UUID')})`; await sql`delete from audiobooks`; await sql`delete from reading_groups`; await limits({ maximumRating: 12 });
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
