// Several people who want the same, a bump once a day, and shows that ask for themselves, on a real database with a stand-in for Seerr that remembers what it was told.
import { afterAll, beforeAll, beforeEach, expect, spyOn, test } from 'bun:test';
import { eq } from 'drizzle-orm';
import { getDb, getSql } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { decideLink } from '../src/lib/catalogue/show-links.server';
import { ingestMetadata } from '../src/lib/catalogue/service.server';
import { SeerrAdapter, SeerrPermission } from '../src/lib/providers/seerr/adapter.server';
import * as readers from '../src/lib/providers/seerr/reader.server';
import * as accounts from '../src/lib/providers/seerr/connection.server';
import type { getSeerr, SeerrAccountScope } from '../src/lib/providers/seerr/connection.server';
import { bumpRequest } from '../src/lib/providers/seerr/bumps.server';
import { tellRemovals } from '../src/lib/providers/seerr/removals.server';
import { askAhead, followShow, seasonNeeded } from '../src/lib/providers/seerr/follows.server';
import { executeSeerrManagement, executeSeerrRequest, manageRequest, requestMedia, requestOptions } from '../src/lib/providers/seerr/requests.server';
import { ownFollows, ownRequests, requestAbout, waitingRequests } from '../src/lib/server/queries/request-pages';
import { requestList } from '../src/lib/server/queries/requests';
import { round } from '../src/lib/server/automations/engine.server';
import type { SessionUser } from '../src/lib/server/auth';
import { ProviderHttpError } from '../src/lib/server/security/provider-fetch';
import { jobExecution } from '../src/lib/server/queue/execution';

const enabled = process.env.COAST_DB_TEST === '1', run = enabled ? test : test.skip, tag = crypto.randomUUID().slice(0, 8);
type Who = { user: SessionUser; scope: SeerrAccountScope; connection: typeof s.providerConnections.$inferSelect };
let ann: Who, ben: Who, boss: Who, seerr: typeof s.providerInstances.$inferSelect, show: string, movie: string, restore = () => {};
const episodes: Record<string, string> = {};
/** What Seerr has. */
type Held = { id: number; status: number; is4k: boolean; type: string; requestedBy: { id: number }; seasons: { seasonNumber: number; status: number }[]; serverId: number; tmdb?: number };
let held: Held[] = [], calls: string[] = [], number = 500;

async function person(name: string, role: 'user' | 'admin', jellyfin: string, external: string, permissions: number): Promise<Who> {
  const db = getDb(), [user] = await db.insert(s.users).values({ username: `${tag}-${name}`, role, owner: role === 'admin', settings: { profile: { displayName: name } } }).returning();
  const [linked] = await db.insert(s.providerConnections).values({ userId: user.id, instanceId: jellyfin, externalUserId: `${tag}-${name}` }).returning();
  const [connection] = await db.insert(s.providerConnections).values({ userId: user.id, instanceId: seerr.id, externalUserId: external, settings: { seerrPermissions: permissions } }).returning();
  return { connection, user: { id: user.id, username: user.username, email: null, role, owner: user.owner, settings: user.settings } as SessionUser, scope: { userId: user.id, instanceId: seerr.id, connectionId: connection.id, accountGeneration: connection.accountGeneration, externalUserId: external,
    linkedInstanceId: jellyfin, linkedConnectionId: linked.id, linkedGeneration: linked.accountGeneration, linkedExternalUserId: `${tag}-${name}` } };
}
function seerrFor(who: Who) {
  const me = Number(who.scope.externalUserId), account = { id: me, permissions: Number(who.connection.settings.seerrPermissions) };
  const adapter = new SeerrAdapter(async (path, init) => {
    const method = init?.method ?? 'GET', at = path.replace('/api/v1', '').split('?')[0]!, id = Number(at.split('/')[2]), one = held.find((entry) => entry.id === id);
    if (at === '/auth/me') return account;
    if (at === '/movie/1994000002') return { id: 1994000002, seasons: [], mediaInfo: { id: 2, status: 2, requests: held.filter(({ type }) => type === 'movie') } };
    if (at === '/tv/1994000001') return { id: 1994000001, seasons: [1, 2, 3, 4].map((seasonNumber) => ({ seasonNumber, episodeCount: 6 })), mediaInfo: { id: 1, status: 2, requests: held.filter(({ type, tmdb }) => type === 'tv' && tmdb !== 1994000003) } };
    if (at === '/tv/1994000003') return { id: 1994000003, seasons: [{ seasonNumber: 1, episodeCount: 2 }], mediaInfo: { id: 3, status: 2, requests: held.filter(({ tmdb }) => tmdb === 1994000003) } };
    if (at.endsWith('/quota')) return { movie: { restricted: false }, tv: { restricted: false } };
    if (at.startsWith('/service/')) return [{ id: 0, name: 'Main', is4k: false, isDefault: true }];
    if (method !== 'GET') calls.push(`${method} ${at}`);
    if (method === 'POST' && at === '/request') {
      const body = JSON.parse(String(init!.body)), made: Held = { id: ++number, status: 1, is4k: false, type: body.mediaType, tmdb: body.mediaId, requestedBy: { id: me }, serverId: 0, seasons: (body.seasons ?? []).map((seasonNumber: number) => ({ seasonNumber, status: 1 })) };
      held.push(made); return made;
    }
    if (method === 'DELETE') { held = held.filter((entry) => entry.id !== id); return {}; }
    // As Seerr 3.5.2 does it: only a manager sends it again, and only one that failed.
    if (method === 'POST' && one && at.endsWith('/retry')) {
      if (!(account.permissions & SeerrPermission.MANAGE_REQUESTS) || one.status !== 4) throw new Error('Refused');
      one.status = 2; return one;
    }
    if (method === 'POST' && one) { one.status = at.endsWith('approve') ? 2 : 3; return one; }
    if (method === 'GET' && one) return one;
    if (method === 'GET' && at.startsWith('/request/')) throw new ProviderHttpError(404);
    throw new Error(`Unexpected ${method} ${at}`);
  }, 'fixture', me);
  return { adapter, scope: who.scope, instance: seerr, connection: who.connection, account, linkedJellyfinUserId: who.scope.linkedExternalUserId } as unknown as Awaited<ReturnType<typeof getSeerr>>;
}
const everybody = () => [ann, ben, boss], find = async (userId: string) => seerrFor(everybody().find(({ user }) => user.id === userId)!);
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
const theirs = async (who: Who) => (await getSql()<{ id: string; state: string; joined: boolean; seasons: number[]; external: string | null }[]>`select id, state, joined, seasons, external_id as external from media_requests where user_id = ${who.user.id} order by joined, external_id`).map((one) => ({ ...one, seasons: [...one.seasons] }));
const want = (who: Who, seasons: number[], mediaId = show) => requestMedia(who.user.id, { mediaId, instanceId: seerr.id, is4k: false, seasons, addToWatchlist: false });
const notes = async (who: Who, kind: string) => (await getSql()<{ title: string }[]>`select title from notifications where user_id = ${who.user.id} and kind = ${kind} order by created_at`).map(({ title }) => title);

beforeAll(async () => {
  if (!enabled) return;
  const db = getDb(), [jellyfin] = await db.insert(s.providerInstances).values({ provider: 'jellyfin', name: tag, baseUrl: 'https://fixture.invalid' }).returning();
  [seerr] = await db.insert(s.providerInstances).values({ provider: 'seerr', name: tag, baseUrl: 'https://fixture.invalid', linkedMediaInstanceId: jellyfin.id }).returning();
  ann = await person('Ann', 'user', jellyfin.id, '42', SeerrPermission.REQUEST); ben = await person('Ben', 'user', jellyfin.id, '43', SeerrPermission.REQUEST);
  boss = await person('Morgan', 'admin', jellyfin.id, '1', SeerrPermission.REQUEST | SeerrPermission.MANAGE_REQUESTS);
  show = (await ingestMetadata({ provider: 'tmdb', externalId: '1994000001', kind: 'show', title: 'Tidefall' })).id;
  movie = (await ingestMetadata({ provider: 'tmdb', externalId: '1994000002', kind: 'movie', title: 'Glass Harbour', runtimeMinutes: 100 })).id;
  for (const season of [1, 2, 3]) {
    const { id: seasonId } = await ingestMetadata({ provider: 'tmdb', externalId: `1994000001:season:${season}`, kind: 'season', title: `Season ${season}`, seasonNumber: season }, { showId: show });
    for (const episode of [1, 2, 3, 4, 5, 6]) {
      const [row] = await db.insert(s.media).values({ kind: 'episode', title: `Episode ${episode}`, sortTitle: `episode ${episode}`, releaseDate: season === 3 ? '2999-01-01' : `202${season}-01-0${episode}` } as never).returning();
      await db.insert(s.episodes).values({ mediaId: row.id, showId: show, seasonId, seasonNumber: season, episodeNumber: episode });
      episodes[`${season}.${episode}`] = row.id;
    }
  }
  const spy = spyOn(accounts, 'getSeerr').mockImplementation(find as never);
  const own = spyOn(readers, 'readerOf').mockImplementation(async () => seerrFor(boss).adapter);
  restore = () => { spy.mockRestore(); own.mockRestore(); };
});
afterAll(async () => {
  if (!enabled) return;
  restore();
  const db = getDb();
  for (const who of everybody()) await db.delete(s.users).where(eq(s.users.id, who.user.id));
  for (const id of [show, movie]) await db.delete(s.works).where(eq(s.works.id, id));
});
beforeEach(async () => {
  if (!enabled) return;
  held = []; calls = [];
  for (const table of ['outbox_actions', 'media_requests', 'request_follows', 'notifications', 'tracking_state', 'availability']) await getSql().unsafe(`delete from ${table}`);
});

run('someone who wants what another asked for joins it, and only the rest is asked for', async () => {
  await want(ann, [1]); await deliver();
  const [{ variants }] = await requestOptions(ben.user.id, show);
  expect(variants.standard!.seasons.map(({ number, joins }) => [number, !!joins])).toEqual([[1, true], [2, false], [3, false], [4, false]]);
  calls = [];
  await want(ben, [1, 2]); await deliver();
  expect(calls).toEqual(['POST /request']);
  expect(await theirs(ben)).toMatchObject([{ joined: false, seasons: [2] }, { joined: true, seasons: [1], external: (await theirs(ann))[0]!.external }]);
  expect(held.map(({ requestedBy, seasons }) => [requestedBy.id, seasons.map(({ seasonNumber }) => seasonNumber)])).toEqual([[42, [1]], [43, [2]]]);
  // It is theirs now, so there is nothing more of it to want.
  await expect(want(ben, [1, 2])).rejects.toBeDefined();
});

run('what may go once it is watched may go in every part it is split into', async () => {
  await want(ann, [1]); await deliver();
  await requestMedia(ben.user.id, { mediaId: show, instanceId: seerr.id, is4k: false, seasons: [1, 2], addToWatchlist: false, removeWatched: true }); await deliver();
  const rows = await getDb().select().from(s.mediaRequests).where(eq(s.mediaRequests.userId, ben.user.id));
  expect(rows.map(({ joined, removeWatched }) => [joined, removeWatched]).sort()).toEqual([[false, true], [true, true]]);
});

run('seasons someone left don’t come back with the next ones they join', async () => {
  await want(ann, [1, 2]); await deliver(); await want(ben, [1]); await deliver();
  await manageRequest(ben.user.id, (await theirs(ben))[0]!.id, 'cancel', ben.user); await deliver();
  await want(ben, [2]); await deliver();
  expect(await theirs(ben)).toMatchObject([{ joined: true, state: 'pending', seasons: [2] }]);
});

run('a movie can be wanted by several, and Seerr hears of it once', async () => {
  await want(ann, [], movie); await deliver(); calls = [];
  await want(ben, [], movie); await deliver();
  expect(calls).toEqual([]);
  expect(await theirs(ben)).toMatchObject([{ joined: true, state: 'pending' }]);
  expect((await ownRequests(ben.user.id))[0]).toMatchObject({ joined: true, item: { title: 'Glass Harbour' } });
});

run('one answer is for everyone, and stands there once', async () => {
  await want(ann, [1]); await deliver(); await want(ben, [1]); await deliver();
  const { people } = await waitingRequests(boss.user);
  expect(people).toMatchObject([{ person: { name: 'Ann' }, requests: [{ seasons: [1], also: [{ name: 'Ben' }] }] }]);
  expect((await requestList(boss.user.id, 1, undefined, { state: 'pending', allUsers: true, summarizeStates: true })).total).toBe(1);
  await manageRequest(boss.user.id, people[0]!.requests[0]!.id, 'approve', boss.user); await deliver();
  expect([...await theirs(ann), ...await theirs(ben)].map(({ state }) => state)).toEqual(['approved', 'approved']);
  expect(await notes(ben, 'request')).toContain('Your request was accepted');
});

run('whoever joined can leave, and asks for it alone when the first takes it back', async () => {
  await want(ann, [1]); await deliver(); await want(ben, [1]); await deliver(); calls = [];
  const [joined] = await theirs(ben);
  await expect(manageRequest(ben.user.id, joined!.id, 'change', ben.user, { seasons: [2], is4k: false })).rejects.toMatchObject({ status: 409 });
  await manageRequest(ben.user.id, joined!.id, 'cancel', ben.user); await deliver();
  expect(calls).toEqual([]);
  expect((await theirs(ben))[0]!.state).toBe('cancelled');
  await want(ben, [1]); await deliver();
  await manageRequest(ann.user.id, (await theirs(ann))[0]!.id, 'cancel', ann.user); await deliver();
  expect((await theirs(ann))[0]!.state).toBe('cancelled');
  // The automations let it go with their next round.
  await round(); await deliver();
  expect((await theirs(ben)).filter(({ state }) => state !== 'cancelled')).toMatchObject([{ joined: false, state: 'pending', seasons: [1] }]);
  expect(held.map(({ requestedBy }) => requestedBy.id)).toEqual([43]);
});

run('a bump works a day after asking and then once a day, and puts it on top for whoever answers', async () => {
  await want(ann, [], movie); await want(ben, [1]); await deliver();
  const [request] = await theirs(ann), later = async (hours: number) => getSql()`update media_requests set created_at = created_at - make_interval(hours => ${hours}), bumped_at = bumped_at - make_interval(hours => ${hours}) where user_id = ${ann.user.id}`;
  await expect(bumpRequest(ann.user.id, request!.id)).rejects.toMatchObject({ status: 409 });
  await later(25);
  await expect(bumpRequest(ben.user.id, request!.id)).rejects.toMatchObject({ status: 404 });
  expect((await waitingRequests(boss.user)).people.map(({ person }) => person.name)).toEqual(['Ann', 'Ben']);
  await getSql()`update media_requests set created_at = now() - interval '3 days' where user_id = ${ben.user.id}`;
  expect((await waitingRequests(boss.user)).people.map(({ person }) => person.name)).toEqual(['Ben', 'Ann']);
  await bumpRequest(ann.user.id, request!.id);
  expect((await waitingRequests(boss.user)).people.map(({ person }) => person.name)).toEqual(['Ann', 'Ben']);
  expect(await notes(boss, 'request-bump')).toEqual(['Ann still wants Glass Harbour']);
  await expect(bumpRequest(ann.user.id, request!.id)).rejects.toMatchObject({ status: 409 });
  await later(24); await bumpRequest(ann.user.id, request!.id);
  // The newest one takes the place of the one before.
  expect(await notes(boss, 'request-bump')).toHaveLength(1);
  await manageRequest(boss.user.id, request!.id, 'decline', boss.user); await deliver(); await later(48);
  await expect(bumpRequest(ann.user.id, request!.id)).rejects.toMatchObject({ status: 409 });
});

run('nothing is bumped before it is out, and a show is out with the first season asked for', async () => {
  const sql = getSql(), days = (at: string | null) => sql`update media set release_date = ${at} where id = ${movie}`, comes = async () => Object.fromEntries((await ownRequests(ann.user.id)).map(({ seasons, comes }) => [seasons.join() || 'movie', comes]));
  const id = async (seasons: string) => (await ownRequests(ann.user.id)).find((one) => one.seasons.join() === seasons)!.id;
  try {
    await days('2999-05-04');
    await want(ann, [], movie); await want(ann, [3]); await deliver();
    await sql`update media_requests set created_at = now() - interval '2 days'`;
    expect(await comes()).toEqual({ movie: '2999-05-04', 3: '2999-01-01' });
    for (const one of ['', '3']) await expect(bumpRequest(ann.user.id, await id(one))).rejects.toMatchObject({ status: 409, message: 'It isn’t out yet. You can bump it once it is.' });
    expect(await notes(boss, 'request-bump')).toEqual([]);
    // Out today is out, and a movie nobody has a day for isn't held back.
    await days(new Date().toISOString().slice(0, 10)); expect((await comes()).movie).toBeUndefined();
    await days(null); expect((await comes()).movie).toBeUndefined();
    await bumpRequest(ann.user.id, await id(''));
    // With a season that is out in it, it can be bumped.
    await sql`update media_requests set seasons = '{2,3}' where media_id = ${show}`;
    expect((await comes())['2,3']).toBeUndefined();
    await bumpRequest(ann.user.id, await id('2,3'));
    // A season without a day isn't out while others of its show have one, and with none at all the show's own day counts.
    await sql`update media_requests set seasons = '{3}', bumped_at = null where media_id = ${show}`;
    await sql`update media set release_date = null where id in ${sql([1, 2, 3, 4, 5, 6].map((episode) => episodes[`3.${episode}`]!))}`;
    expect((await comes())[3]).toBeNull();
    await expect(bumpRequest(ann.user.id, await id('3'))).rejects.toMatchObject({ status: 409 });
  } finally {
    await days(null);
    await sql`update media set release_date = '2999-01-01' where id in ${sql([1, 2, 3, 4, 5, 6].map((episode) => episodes[`3.${episode}`]!))}`;
  }
});

run('whoever manages requests can still cancel their own after the yes', async () => {
  await want(ann, [1]); await want(boss, [2]); await deliver();
  expect((await ownRequests(boss.user.id))[0]!.cancels).toBeUndefined();
  await getSql()`update media_requests set state = 'approved'`;
  expect((await ownRequests(boss.user.id))[0]!.cancels).toBe(true);
  expect((await ownRequests(ann.user.id))[0]!.cancels).toBeUndefined();
});

run('a bump by whoever joined counts for the one request they share', async () => {
  await want(ann, [1]); await deliver(); await want(ben, [1]); await want(boss, [], movie); await deliver();
  await getSql()`update media_requests set created_at = created_at - interval '2 days'`;
  const [first] = await theirs(ann), [joined] = await theirs(ben), told = async () => [...await getSql()<{ title: string; body: string; opens: string }[]>`select title, body, data->>'subjectId' as opens from notifications where user_id = ${boss.user.id} and kind = 'request-bump'`];
  await bumpRequest(ben.user.id, joined!.id);
  const top = (await waitingRequests(boss.user)).people[0]!;
  expect(top).toMatchObject({ person: { name: 'Ann' }, requests: [{ id: first!.id, also: [{ name: 'Ben' }] }] });
  expect(top.requests[0]!.bumped).toBeDefined();
  expect(await told()).toEqual([{ title: 'Ben still wants Tidefall', body: '2 people want it', opens: first!.id }]);
  // Ann can still bump too, and it stays one note.
  await bumpRequest(ann.user.id, first!.id);
  expect(await told()).toEqual([{ title: 'Ann still wants Tidefall', body: '2 people want it', opens: first!.id }]);
});

run('a bump goes to the front of your own queue and leaves everyone else’s alone', async () => {
  await want(ann, [1]); await want(ann, [], movie); await want(ben, [2]);
  await getSql()`delete from outbox_actions`;
  await getSql()`insert into request_holds(request_id, automation_id, why, turn) select id, 'coast', 'quota', created_at from media_requests on conflict (request_id) do update set why = 'quota', released_at = null, turn = excluded.turn`;
  const film = (await getSql()<{ id: string }[]>`select id from media_requests where media_id = ${movie}`)[0]!.id, line = async (who: Who) => (await getSql()<{ id: string }[]>`select r.id from request_holds h join media_requests r on r.id = h.request_id where r.user_id = ${who.user.id} order by h.turn`).map(({ id }) => id);
  const before = await line(ben);
  expect((await line(ann))[1]).toBe(film);
  await getSql()`update media_requests set created_at = now() - interval '2 days'`;
  await bumpRequest(ann.user.id, film);
  expect((await line(ann))[0]).toBe(film);
  expect(await line(ben)).toEqual(before);
});

run('a show that asks by itself goes to Later when that is wanted', async () => {
  const kept = async () => (await requestAbout(ann.user.id, show)).keeps === false, ask = (more: object) => followShow(ann.user.id, { mediaId: show, on: true, mode: 'new', instanceId: seerr.id, ...more });
  await ask({});
  expect(await kept()).toBe(false);
  await ask({ watchlist: true });
  expect(await kept()).toBe(true);
});

run('only new seasons starts after the last one that is out', async () => {
  expect(await followShow(ann.user.id, { mediaId: show, on: true, mode: 'new', instanceId: seerr.id })).toEqual({ follows: 'new' });
  expect((await getSql()<{ after: number }[]>`select after_season as after from request_follows`)[0]!.after).toBe(2);
  expect(await ownFollows(ann.user.id)).toMatchObject([{ mode: 'new', item: { title: 'Tidefall' } }]);
  expect(await theirs(ann)).toEqual([]);
});

run('automatic asks for the season someone needs, and for the next near its end', async () => {
  const saw = (episode: string) => getSql()`insert into tracking_state(user_id, media_id, watched) values(${ann.user.id}, ${episodes[episode]!}, true) on conflict (user_id, media_id) do update set watched = true`;
  expect(await seasonNeeded(ann.user.id, show)).toBe(1);
  await followShow(ann.user.id, { mediaId: show, on: true, mode: 'auto', instanceId: seerr.id });
  expect(await requestAbout(ann.user.id, show)).toMatchObject({ follows: 'auto', needs: 1 });
  await askAhead(); await askAhead(); await deliver();
  expect((await theirs(ann)).map(({ seasons }) => seasons)).toEqual([[1]]);
  await saw('1.1'); await saw('1.2'); await askAhead();
  expect(await theirs(ann)).toHaveLength(1);
  // Three left of six.
  await saw('1.3'); await askAhead(); await askAhead(); await deliver();
  expect((await theirs(ann)).map(({ seasons }) => seasons)).toEqual([[1], [2]]);
  // What they took back is not asked for again.
  await manageRequest(ann.user.id, (await theirs(ann))[1]!.id, 'cancel', ann.user); await deliver();
  await getSql()`update request_follows set checked_at = now() - interval '2 days'`; await askAhead(); await deliver();
  expect((await theirs(ann)).filter(({ state }) => state !== 'cancelled')).toHaveLength(1);
});

run('automatic skips a season that is there, and tries again in an hour when none can be asked for', async () => {
  await followShow(ann.user.id, { mediaId: show, on: true, mode: 'auto', instanceId: seerr.id });
  let tries = 0;
  const refuse = (async () => { tries += 1; throw new Error('No requests left'); }) as never;
  await askAhead(undefined, refuse); await askAhead(undefined, refuse);
  expect(tries).toBe(1);
  await getSql()`update request_follows set checked_at = checked_at - interval '61 minutes'`;
  await askAhead(undefined, refuse);
  expect(tries).toBe(2);
});

run('admins hear once that something may go, when everyone who asked has watched it, and nothing is removed', async () => {
  const db = getSql(), seen = async (who: Who, media: string, watched = true, at = 'now()') => db.unsafe(`insert into tracking_state(user_id, media_id, watched, position_seconds, last_watched_at) values('${who.user.id}', '${media}', ${watched}, ${watched ? 0 : 60}, ${at})
    on conflict (user_id, media_id) do update set watched = excluded.watched, last_watched_at = excluded.last_watched_at`);
  const may = (who: Who, seasons: number[], mediaId = show) => requestMedia(who.user.id, { mediaId, instanceId: seerr.id, seasons, addToWatchlist: false, removeWatched: true }), here = () => db`update media_requests set state = 'available', ready_at = now()`;
  // Seen before it was asked for doesn't count.
  await seen(ann, movie, true, "now() - interval '1 year'"); await may(ann, [], movie); await deliver(); await want(ben, [], movie); await deliver(); await here(); calls = [];
  expect(await tellRemovals()).toBe(0);
  await seen(ann, movie); expect(await tellRemovals()).toBe(0);
  // Ben wants it too, and has begun.
  await seen(ben, movie, false); expect(await tellRemovals()).toBe(0);
  await seen(ben, movie);
  // Someone who never asked is in the middle of it.
  await seen(boss, movie, false); expect(await tellRemovals()).toBe(0);
  await seen(boss, movie, false, "now() - interval '15 days'"); expect(await tellRemovals()).toBe(1);
  expect(await tellRemovals()).toBe(0);
  expect(await notes(boss, 'request-remove')).toEqual(['Glass Harbour can be removed']);
  expect([...await notes(ann, 'request-remove'), ...await notes(ben, 'request-remove')]).toEqual([]);
  // Once an admin removed it, anyone who had it can ask again.
  held[0]!.status = 5; await want(ben, [], movie); expect((await theirs(ben)).map(({ state }) => state).sort()).toEqual(['available', 'pending']);
  await db`delete from outbox_actions`; await db`delete from media_requests where media_id = ${movie}`;
  // A season has to be watched in full, and one that isn't out yet can't be.
  await may(ann, [1, 3]); await deliver(); await here();
  for (const [name, id] of Object.entries(episodes)) if (name.startsWith('1.') && name !== '1.6') await seen(ann, id);
  await seen(ann, episodes['1.6']!); expect(await tellRemovals()).toBe(0);
  await db`update media_requests set seasons = '{1}' where media_id = ${show}`; expect(await tellRemovals()).toBe(1);
  expect((await db<{ body: string }[]>`select body from notifications where kind = 'request-remove' and title like 'Tidefall%'`)[0]!.body).toBe('Season 1. Everyone who asked has watched it');
  expect(calls.filter((call) => call.startsWith('DELETE'))).toEqual([]);
});

run('without the switch nobody is told, and what asks by itself takes the switch along', async () => {
  await want(ann, [], movie); await deliver();
  await getSql()`update media_requests set state = 'available', ready_at = now()`;
  await getSql()`insert into tracking_state(user_id, media_id, watched, last_watched_at) values(${ann.user.id}, ${movie}, true, now())`;
  expect(await tellRemovals()).toBe(0);
  await followShow(ann.user.id, { mediaId: show, on: true, mode: 'auto', removeWatched: true }); await askAhead();
  expect([...await getSql()`select remove_watched as may from media_requests where media_id = ${show}`]).toMatchObject([{ may: true }]);
});

run('one that failed is sent again as it is, for everyone who wants it, and nothing else is', async () => {
  for (const [seasons, id] of [[[], movie], [[1], show]] as [number[], string][]) {
    held = []; for (const table of ['outbox_actions', 'media_requests', 'notifications']) await getSql().unsafe(`delete from ${table}`);
    await want(ann, seasons, id); await deliver(); await want(ben, seasons, id); await deliver();
    const [mine] = await theirs(ann), again = (who: Who) => manageRequest(who.user.id, mine!.id, 'again', who.user);
    await expect(again(ann)).rejects.toMatchObject({ status: 409 });
    held[0]!.status = 4; await getSql()`update media_requests set state = 'failed'`; calls = [];
    // Seerr and Coast both take no second one beside it.
    await expect(want(ann, seasons, id)).rejects.toMatchObject({ status: 409 });
    await getSql()`insert into notifications(user_id, kind, title, source_key) values(${ann.user.id}, 'request', 'Failed', ${`seerr:${seerr.id}:${mine!.external}:failed`})`;
    await expect(again(ben)).rejects.toMatchObject({ status: 403 });
    await again(ann);
    expect((await theirs(ann))[0]!.state).toBe('approved');
    await expect(again(ann)).rejects.toMatchObject({ status: 409 });
    await deliver();
    expect(calls).toEqual([`POST /request/${mine!.external}/retry`]);
    expect(held.map(({ status }) => status)).toEqual([2]);
    expect([...await theirs(ann), ...await theirs(ben)].map(({ state }) => state)).toEqual(['approved', 'approved']);
    expect(await notes(ann, 'request')).not.toContain('Failed');
  }
});

run('one that Seerr has sent again or lost meanwhile isn’t sent twice', async () => {
  for (const [status, state] of [[2, 'approved'], [undefined, 'cancelled']] as const) {
    held = []; for (const table of ['outbox_actions', 'media_requests']) await getSql().unsafe(`delete from ${table}`);
    await want(ann, [], movie); await deliver();
    if (status) held[0]!.status = status; else held = [];
    await getSql()`update media_requests set state = 'failed'`; calls = [];
    await manageRequest(ann.user.id, (await theirs(ann))[0]!.id, 'again', ann.user); await deliver();
    expect(calls).toEqual([]);
    expect((await theirs(ann))[0]!.state).toBe(state);
  }
});

run('a season that is a show of its own is asked for as that show, and what is here needs no asking', async () => {
  const db = getDb(), { id: part } = await ingestMetadata({ provider: 'tmdb', externalId: '1994000003', kind: 'show', title: 'The Undertow' });
  try {
    const { id: seasonId } = await ingestMetadata({ provider: 'tmdb', externalId: '1994000003:season:1', kind: 'season', title: 'Season 1', seasonNumber: 1 }, { showId: part }), ids: string[] = [];
    for (const episode of [1, 2]) {
      const [row] = await db.insert(s.media).values({ kind: 'episode', title: `Episode ${episode}`, sortTitle: `episode ${episode}`, releaseDate: `2025-01-0${episode}` } as never).returning();
      await db.insert(s.episodes).values({ mediaId: row.id, showId: part, seasonId, seasonNumber: 1, episodeNumber: episode }); ids.push(row.id);
    }
    expect(await decideLink({ rootId: show, seasonNumber: 5, partId: part, partSeason: 1 }, 'both')).toBe(true);
    const seasons = async (who: Who, id = show) => (await requestOptions(who.user.id, id))[0]!.variants.standard!.seasons.map(({ number, joins, requested, available }) => [number, !!joins, !!requested, !!available]);
    expect((await seasons(ann)).at(-1)).toEqual([5, false, false, false]);
    // Both at once: one goes to the show, the other to the title it really is.
    const made = await want(ann, [2, 5]); await deliver();
    expect(made.also).toHaveLength(1);
    expect(held.map(({ tmdb, seasons: asked }) => [tmdb, asked.map(({ seasonNumber }) => seasonNumber)])).toEqual([[1994000001, [2]], [1994000003, [1]]]);
    expect((await seasons(ann)).at(-1)).toEqual([5, false, true, false]);
    expect(await seasons(ann, part)).toEqual([[1, false, true, false]]);
    // Someone else can join it from either side, and is one request with it.
    expect((await seasons(ben)).at(-1)).toEqual([5, true, true, false]);
    await want(ben, [5]); await deliver();
    expect(held).toHaveLength(2);
    await want(ben, [1], part).catch(() => {}); await deliver();
    expect(held).toHaveLength(2); expect(await theirs(ben)).toMatchObject([{ joined: true, seasons: [1] }]);
    // Following the whole show doesn't ask for it again.
    await followShow(ann.user.id, { mediaId: show, on: true, mode: 'auto', instanceId: seerr.id });
    await getSql()`insert into tracking_state(user_id, media_id, watched) values(${ann.user.id}, ${episodes['3.1']!}, true)`;
    await askAhead(); await deliver();
    expect(held.filter(({ tmdb }) => tmdb === 1994000003)).toHaveLength(1);
    // With its files here there is nothing to ask for, from neither side.
    held = []; for (const table of ['outbox_actions', 'media_requests', 'request_follows']) await getSql().unsafe(`delete from ${table}`);
    const [jellyfin] = await db.select().from(s.providerConnections).where(eq(s.providerConnections.id, ann.scope.linkedConnectionId!));
    for (const mediaId of ids) {
      const [item] = await db.insert(s.providerItems).values({ instanceId: jellyfin.instanceId, externalId: `${tag}-${mediaId}`, kind: 'episode', mediaId, snapshot: {} } as never).returning();
      await db.insert(s.availability).values({ userId: ann.user.id, connectionId: jellyfin.id, mediaId, providerItemId: item.id, state: 'available', source: 'jellyfin' } as never);
    }
    expect((await seasons(ann)).at(-1)?.[3]).toBe(true);
    expect((await seasons(ann, part))[0]?.[3]).toBe(true);
    await expect(want(ann, [5])).rejects.toBeDefined();
  } finally { await db.delete(s.works).where(eq(s.works.id, part)); }
});
