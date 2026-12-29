// The pages about requests on a real database: what stands in your list, what waits for whoever answers, changing and taking back, and what a no says.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { eq } from 'drizzle-orm';
import { getDb, getSql } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { ingestMetadata } from '../src/lib/catalogue/service.server';
import { SeerrAdapter, SeerrPermission } from '../src/lib/providers/seerr/adapter.server';
import type { getSeerr, SeerrAccountScope } from '../src/lib/providers/seerr/connection.server';
import { askNewSeasons, followShow } from '../src/lib/providers/seerr/follows.server';
import { executeSeerrManagement, manageRequest, parseManageInput } from '../src/lib/providers/seerr/requests.server';
import { oneRequest, ownRequests, requestAbout, sizeOf, waitingRequests } from '../src/lib/server/queries/request-pages';
import type { SessionUser } from '../src/lib/server/auth';
import { jobExecution } from '../src/lib/server/queue/execution';

const enabled = process.env.COAST_DB_TEST === '1', run = enabled ? test : test.skip, tag = crypto.randomUUID().slice(0, 8);
type Who = { user: SessionUser; scope: SeerrAccountScope; connection: typeof s.providerConnections.$inferSelect };
let ann: Who, boss: Who, seerr: typeof s.providerInstances.$inferSelect, show: string, movie: string;
const manages = SeerrPermission.REQUEST | SeerrPermission.MANAGE_REQUESTS;

async function person(name: string, role: 'user' | 'admin', jellyfin: string, external: string, permissions: number): Promise<Who> {
  const db = getDb(), [user] = await db.insert(s.users).values({ username: `${tag}-${name}`, role, settings: { profile: { displayName: name } } }).returning();
  const [linked] = await db.insert(s.providerConnections).values({ userId: user.id, instanceId: jellyfin, externalUserId: `${tag}-${name}` }).returning();
  const [connection] = await db.insert(s.providerConnections).values({ userId: user.id, instanceId: seerr.id, externalUserId: external, settings: { seerrPermissions: permissions } }).returning();
  return { connection, user: { id: user.id, username: user.username, email: null, role, settings: user.settings } as SessionUser, scope: { userId: user.id, instanceId: seerr.id, connectionId: connection.id, accountGeneration: connection.accountGeneration, externalUserId: external,
    linkedInstanceId: jellyfin, linkedConnectionId: linked.id, linkedGeneration: linked.accountGeneration, linkedExternalUserId: `${tag}-${name}` } };
}
beforeAll(async () => {
  if (!enabled) return;
  const db = getDb(), [jellyfin] = await db.insert(s.providerInstances).values({ provider: 'jellyfin', name: tag, baseUrl: 'https://fixture.invalid' }).returning();
  [seerr] = await db.insert(s.providerInstances).values({ provider: 'seerr', name: tag, baseUrl: 'https://fixture.invalid', linkedMediaInstanceId: jellyfin.id }).returning();
  ann = await person('Ann', 'user', jellyfin.id, '42', SeerrPermission.REQUEST);
  boss = await person('Morgan', 'admin', jellyfin.id, '1', manages);
  show = (await ingestMetadata({ provider: 'tmdb', externalId: '1993000001', kind: 'show', title: 'Winterkeep' })).id;
  movie = (await ingestMetadata({ provider: 'tmdb', externalId: '1993000002', kind: 'movie', title: 'Low Sun', runtimeMinutes: 100 })).id;
  for (const season of [1, 2]) {
    await ingestMetadata({ provider: 'tmdb', externalId: `1993000001:season:${season}`, kind: 'season', title: `Season ${season}`, seasonNumber: season }, { showId: show });
  }
});
afterAll(async () => {
  if (!enabled) return;
  const db = getDb();
  for (const who of [ann, boss]) await db.delete(s.users).where(eq(s.users.id, who.user.id));
  for (const id of [show, movie]) await db.delete(s.works).where(eq(s.works.id, id));
});

type Row = typeof s.mediaRequests.$inferInsert;
const ask = async (more: Partial<Row> = {}) => (await getDb().insert(s.mediaRequests).values({ userId: ann.user.id, instanceId: seerr.id, mediaId: show, seasons: [1], externalId: String(Math.floor(Math.random() * 1e9)), serverId: 0, ...more }).returning())[0];
const row = async (id: string) => (await getDb().select().from(s.mediaRequests).where(eq(s.mediaRequests.id, id)))[0];
const clear = () => getSql()`delete from media_requests`;
/** Runs what was put in the queue for a request against a Seerr that is not there, and gives back what that was asked. */
async function carry(who: Who, request: string, answers: Record<string, unknown> = {}) {
  const [action] = await getDb().update(s.outboxActions).set({ state: 'running', attempts: 1 }).where(eq(s.outboxActions.kind, 'seerr.manage')).returning();
  const calls: { method: string; path: string; body?: Record<string, unknown> }[] = [], saved = await row(request), account = { id: Number(who.scope.externalUserId), permissions: Number(who.connection.settings.seerrPermissions) };
  const adapter = new SeerrAdapter(async (path, init) => {
    const method = init?.method ?? 'GET', at = path.replace('/api/v1', '');
    if (method !== 'GET') calls.push({ method, path: at, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (at === '/auth/me') return account;
    const given = answers[`${method} ${at}`];
    if (given) return given;
    if (at === `/request/${saved.externalId}`) return { id: Number(saved.externalId), status: 1, serverId: 0, profileId: 7, rootFolder: '/tv', requestedBy: { id: 42 }, seasons: [...saved.seasons].map((seasonNumber) => ({ seasonNumber, status: 1 })), ...(method === 'PUT' ? { seasons: (JSON.parse(String(init!.body)).seasons as number[]).map((seasonNumber) => ({ seasonNumber, status: 1 })) } : {}) };
    return { id: Number(saved.externalId), status: 2 };
  }, 'fixture', account.id);
  const resolve = (async () => ({ adapter, scope: who.scope, instance: seerr, connection: who.connection, account, linkedJellyfinUserId: who.scope.linkedExternalUserId })) as unknown as typeof getSeerr;
  await jobExecution.run({ id: action.id, attempts: 1, purpose: 'interactive', started: performance.now(), checkpoints: 0 }, () => executeSeerrManagement(action as never, resolve));
  await getDb().delete(s.outboxActions).where(eq(s.outboxActions.id, action.id));
  return calls;
}

run('your list has what moves, what came and was not begun, and a no until it is asked again', async () => {
  await clear();
  const waits = await ask({ seasons: [2, 1] }), came = await ask({ mediaId: movie, seasons: [], state: 'available' }), no = await ask({ state: 'declined', declineReason: 'No room right now', answeredBy: boss.user.id, answeredAt: new Date(), createdAt: new Date(Date.now() + 1000) });
  await ask({ state: 'cancelled' });
  const list = await ownRequests(ann.user.id);
  expect(list.map(({ id }) => id).sort()).toEqual([waits.id, came.id, no.id].sort());
  expect(list.find(({ id }) => id === waits.id)).toMatchObject({ seasons: [1, 2], state: 'pending', sent: true, follows: false, item: { title: 'Winterkeep' } });
  expect(list.find(({ id }) => id === no.id)!.answer).toMatchObject({ by: 'Morgan', reason: 'No room right now' });
  // Nobody else gets to see it, unless they answer requests.
  await expect(oneRequest({ ...ann.user, id: crypto.randomUUID() }, waits.id)).rejects.toMatchObject({ status: 404 });
  expect((await oneRequest(boss.user, waits.id)).person).toMatchObject({ name: 'Ann' });
  await ask({ createdAt: new Date(Date.now() + 5000), seasons: [1] });
  expect((await ownRequests(ann.user.id)).some(({ id }) => id === no.id)).toBe(false);
  await getSql()`insert into tracking_state(user_id, media_id, position_seconds) values(${ann.user.id}, ${movie}, 60)`;
  expect((await ownRequests(ann.user.id)).some(({ id }) => id === came.id)).toBe(false);
});

run('what waits is by person, and an answer can be taken back until it leaves', async () => {
  await clear();
  const one = await ask(), two = await ask({ mediaId: movie, seasons: [] });
  await expect(waitingRequests(ann.user)).rejects.toMatchObject({ status: 403 });
  const waits = await waitingRequests(boss.user);
  expect(waits).toMatchObject({ may: true, people: [{ person: { name: 'Ann' }, watched: 0, of: 0, before: false }] });
  expect(waits.people[0]!.requests).toHaveLength(2);
  await manageRequest(boss.user.id, one.id, 'approve', boss.user, { undo: true });
  expect((await waitingRequests(boss.user)).people[0]!.requests.map(({ id }) => id)).toEqual([two.id]);
  const [job] = await getSql()<{ later: boolean }[]>`select next_attempt_at > now() + interval '5 seconds' as later from outbox_actions where kind = 'seerr.manage' and state = 'pending'`;
  expect(job.later).toBe(true);
  await manageRequest(boss.user.id, one.id, 'take-back', boss.user);
  expect((await waitingRequests(boss.user)).people[0]!.requests).toHaveLength(2);
  await expect(manageRequest(boss.user.id, one.id, 'take-back', boss.user)).rejects.toMatchObject({ status: 409 });
  await getSql()`delete from outbox_actions where kind = 'seerr.manage'`;
});

run('a no keeps who said it and why, and tells whoever asked', async () => {
  await clear();
  const request = await ask();
  await manageRequest(boss.user.id, request.id, 'decline', boss.user, { reason: 'No room right now' });
  const calls = await carry(boss, request.id);
  expect(calls.map(({ method, path }) => `${method} ${path}`)).toEqual([`POST /request/${request.externalId}/decline`]);
  expect(await row(request.id)).toMatchObject({ state: 'declined', answeredBy: boss.user.id, declineReason: 'No room right now' });
  const [note] = await getSql()<{ title: string; body: string }[]>`select title, body from notifications where user_id = ${ann.user.id} and kind = 'request' order by created_at desc limit 1`;
  expect(note).toEqual({ title: 'Your request was declined', body: 'Winterkeep · No room right now' });
});

run('other seasons reach Seerr with everything it had, and a yes to fewer changes them first', async () => {
  await clear();
  const request = await ask({ seasons: [1, 2] });
  const queue = (who: Who, payload: Record<string, unknown>) => getDb().insert(s.outboxActions).values({ userId: who.user.id, connectionId: who.connection.id, kind: 'seerr.manage', payload: { requestId: request.id, expectedState: 'pending', ...payload } });
  await queue(ann, { action: 'change', seasons: [2], is4k: false, serverId: 0 });
  // Until it is there, the list says what it will be.
  expect((await ownRequests(ann.user.id))[0]!.seasons).toEqual([2]);
  expect(await carry(ann, request.id)).toEqual([{ method: 'PUT', path: `/request/${request.externalId}`, body: { mediaType: 'tv', seasons: [2], serverId: 0, profileId: 7, rootFolder: '/tv' } }]);
  expect([...(await row(request.id)).seasons]).toEqual([2]);
  await getDb().update(s.mediaRequests).set({ seasons: [1, 2] }).where(eq(s.mediaRequests.id, request.id));
  await queue(boss, { action: 'approve', seasons: [1] });
  expect((await carry(boss, request.id)).map(({ method, path }) => `${method} ${path}`)).toEqual([`PUT /request/${request.externalId}`, `POST /request/${request.externalId}/approve`]);
  expect(await row(request.id)).toMatchObject({ state: 'approved', answeredBy: boss.user.id });
  expect([...(await row(request.id)).seasons]).toEqual([1]);
});

run('a movie can be changed without seasons, and a show cannot lose all of them', async () => {
  await clear();
  const film = await ask({ mediaId: movie, seasons: [] }), show = await ask({ seasons: [1, 2] });
  const { action, ...more } = parseManageInput({ action: 'change', seasons: [], is4k: false });
  await manageRequest(ann.user.id, film.id, action, ann.user, more);
  expect((await row(film.id)).state).toBe('pending');
  await expect(manageRequest(ann.user.id, show.id, action, ann.user, more)).rejects.toMatchObject({ status: 409 });
  expect([...(await row(show.id)).seasons]).toEqual([1, 2]);
});

run('a change after someone answered leaves the answer, and another quality is a new request before the old one goes', async () => {
  await clear();
  const request = await ask({ mediaId: movie, seasons: [] });
  const queue = () => getDb().insert(s.outboxActions).values({ userId: ann.user.id, connectionId: ann.connection.id, kind: 'seerr.manage', payload: { requestId: request.id, expectedState: 'pending', action: 'change', seasons: [], is4k: true, serverId: 3 } });
  await getDb().update(s.providerConnections).set({ settings: { seerrPermissions: SeerrPermission.REQUEST | SeerrPermission.REQUEST_4K } }).where(eq(s.providerConnections.id, ann.connection.id));
  ann.connection.settings = { seerrPermissions: SeerrPermission.REQUEST | SeerrPermission.REQUEST_4K };
  await queue();
  expect(await carry(ann, request.id, { [`GET /request/${request.externalId}`]: { id: 1, status: 2 } })).toEqual([]);
  expect((await row(request.id)).is4k).toBe(false);
  await queue();
  const calls = await carry(ann, request.id, { 'GET /movie/1993000002': { id: 1993000002, seasons: [] }, 'POST /request': { id: 777, status: 1, is4k: true, serverId: 3, requestedBy: { id: 42 } } });
  expect(calls.map(({ method, path }) => `${method} ${path}`)).toEqual(['POST /request', `DELETE /request/${request.externalId}`]);
  expect(await row(request.id)).toMatchObject({ externalId: '777', is4k: true, serverId: 3, state: 'pending' });
});

run('a show asked for from now on asks for a season that is new, once, and never for one that was refused', async () => {
  await clear();
  await ask({ seasons: [3], state: 'declined' });
  expect(await followShow(ann.user.id, { mediaId: show, on: true })).toEqual({ follows: 'new' });
  expect((await requestAbout(ann.user.id, show)).follows).toBe('new');
  const variant = { serverId: 0, requestable: true, available: false, requested: false, seasons: [1, 2, 3, 4].map((number) => ({ number, requested: false, mine: false, available: number === 2 })) };
  const asked: unknown[] = [], options = (async () => [{ instanceId: seerr.id, variants: { standard: variant, fourK: null } }]) as never, take = (async (_: string, input: unknown) => { asked.push(input); }) as never;
  // A season that is announced already is new too, so the first look comes right away, and the next one a day later.
  await askNewSeasons(ann.user.id, seerr.id, options, take);
  await askNewSeasons(ann.user.id, seerr.id, options, take);
  expect(asked).toEqual([{ mediaId: show, instanceId: seerr.id, is4k: false, seasons: [4], addToWatchlist: false, removeWatched: false }]);
  expect(await followShow(ann.user.id, { mediaId: show, on: false })).toEqual({ follows: false });
});

run('all there is to ask for comes with its seasons, and a size only when the library tells one', async () => {
  const about = await requestAbout(ann.user.id, show);
  expect(about.seasons.map(({ number, item }) => [number, item?.title])).toEqual([[1, 'Season 1'], [2, 'Season 2']]);
  // Nothing here has a picture that is only of its season, and one of the show is not passed off as such.
  expect(about.seasons.map(({ wide }) => wide)).toEqual([undefined, undefined]);
  expect(about.collection).toBeUndefined();
  expect(await sizeOf(movie, false)).toBeUndefined();
});
