// Reports on a real database: telling and having it too, who sees whom, the way to fixed, and an issue in a made-up Seerr that stays in step.
import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import { eq } from 'drizzle-orm';
import { ingestMetadata } from '../src/lib/catalogue/service.server';
import { SeerrAdapter, SeerrPermission } from '../src/lib/providers/seerr/adapter.server';
import type { getSeerr } from '../src/lib/providers/seerr/connection.server';
import { anotherCopy } from '../src/lib/reports/copy.server';
import { oneReport, ownReports, reportAbout, reportLinks, waitingReports } from '../src/lib/reports/read.server';
import { executeReport, followIssues, messageOf } from '../src/lib/reports/seerr.server';
import { report, step } from '../src/lib/reports/service.server';
import type { SessionUser } from '../src/lib/server/auth';
import { getConfig } from '../src/lib/server/config';
import { getDb, getSql } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { ProviderHttpError } from '../src/lib/server/security/provider-fetch';

const enabled = process.env.COAST_DB_TEST === '1', run = enabled ? test : test.skip, tag = crypto.randomUUID().slice(0, 8);
type Who = { user: SessionUser; connection?: typeof s.providerConnections.$inferSelect };
let ann: Who, sol: Who, pip: Who, boss: Who, seerr: typeof s.providerInstances.$inferSelect, show: string, season: string, episode: string, movie: string, game: string;

async function person(name: string, role: 'user' | 'admin', external?: string, permissions = 0): Promise<Who> {
  const db = getDb(), [user] = await db.insert(s.users).values({ username: `${tag}-${name}`, role, settings: { profile: { displayName: name } } }).returning();
  const [connection] = external ? await db.insert(s.providerConnections).values({ userId: user!.id, instanceId: seerr.id, externalUserId: external, settings: { seerrPermissions: permissions } }).returning() : [];
  return { connection, user: { id: user!.id, username: user!.username, email: null, role, settings: user!.settings } as SessionUser };
}

type Comment = { id: number; message: string; createdAt: string; user: { id: number; displayName: string } };
type Issue = { id: number; issueType: number; status: number; problemSeason: number; problemEpisode: number; updatedAt: string; media: { id: number }; createdBy: { id: number }; modifiedBy?: { id: number }; comments: Comment[] };
/** A Seerr that is only in memory, with as much of it as reports use. */
const fake = {
  issues: [] as Issue[], calls: [] as string[], known: true, copies: { status: 5, requests: [] as { id: number; status: number }[] }, tick: 0,
  permissions: { 42: SeerrPermission.CREATE_ISSUES, 1: SeerrPermission.MANAGE_ISSUES | SeerrPermission.MANAGE_REQUESTS | SeerrPermission.REQUEST } as Record<number, number>,
  now: () => new Date(Date.UTC(2027, 0, 1) + (fake.tick += 1000)).toISOString(),
  comment: (issue: Issue, id: number, message: string) => { issue.comments.push({ id: issue.id * 100 + issue.comments.length, message, createdAt: new Date().toISOString(), user: { id, displayName: `Seerr ${id}` } }); issue.updatedAt = fake.now(); },
  adapter: (id: number) => new SeerrAdapter(async (path, init) => {
    const method = init?.method ?? 'GET', url = new URL(path.replace('/api/v1', ''), 'https://fixture.invalid'), at = url.pathname, body = init?.body ? JSON.parse(String(init.body)) : {};
    if (method !== 'GET') fake.calls.push(`${id} ${method} ${at}${url.search}`);
    if (at === '/auth/me') return { id, permissions: fake.permissions[id] };
    if (at.startsWith('/movie/') || at.startsWith('/tv/')) return { id: Number(at.split('/')[2]), ...(fake.known ? { mediaInfo: { id: 7, status: fake.copies.status, serviceUrl: 'https://radarr.invalid/movie/7', requests: fake.copies.requests } } : {}) };
    if (at === '/request' && method === 'POST') return { id: 900, status: 2, requestedBy: { id }, media: { id: 7, tmdbId: body.mediaId, status: 3 } };
    if (at === '/media/7/file') { fake.copies = { status: 7, requests: [] }; return null; }
    if (at === '/issue' && method === 'GET') return { results: fake.issues.toSorted((one, other) => Date.parse(other.updatedAt) - Date.parse(one.updatedAt)).slice(Number(url.searchParams.get('skip')), Number(url.searchParams.get('skip')) + Number(url.searchParams.get('take'))) };
    if (at === '/issue') {
      const issue: Issue = { id: fake.issues.length + 1, issueType: body.issueType, status: 1, problemSeason: body.problemSeason, problemEpisode: body.problemEpisode, updatedAt: '', media: { id: body.mediaId }, createdBy: { id }, comments: [] };
      fake.issues.push(issue);
      fake.comment(issue, id, body.message);
      return issue;
    }
    const [, , number, what] = at.split('/'), issue = fake.issues.find((one) => one.id === Number(number));
    if (!issue) throw new ProviderHttpError(404);
    if (what === 'comment') fake.comment(issue, id, body.message);
    else if (what) Object.assign(issue, { status: what === 'open' ? 1 : 2, modifiedBy: { id }, updatedAt: fake.now() });
    return structuredClone(issue);
  }, 'fixture', id),
};
const resolve = (async (userId: string) => {
  const who = [ann, boss].find(({ user }) => user.id === userId)!, id = Number(who.connection!.externalUserId);
  return { adapter: fake.adapter(id), account: { id, permissions: fake.permissions[id] }, connection: who.connection, instance: seerr };
}) as unknown as typeof getSeerr;
const reader = async () => fake.adapter(1);
/** Runs what waits in the queue for Seerr. */
async function carry() {
  const jobs = await getDb().update(s.outboxActions).set({ state: 'succeeded' }).where(eq(s.outboxActions.state, 'pending')).returning();
  for (const job of jobs.filter(({ kind }) => kind === 'seerr.report')) await executeReport(job as never, resolve, reader);
  return jobs.length;
}
const notes = async (who: Who) => Array.from(await getSql()<{ kind: string; title: string; body: string }[]>`select kind, title, body from notifications where user_id = ${who.user.id} order by created_at, id`, (note) => ({ ...note }));
const friends = (one: Who, other: Who) => getSql()`insert into friendships(user_a, user_b, requested_by, state) values(least(${one.user.id}::uuid, ${other.user.id}::uuid), greatest(${one.user.id}::uuid, ${other.user.id}::uuid), ${one.user.id}, 'accepted')`;

beforeAll(async () => {
  if (!enabled) return;
  const db = getDb();
  [seerr] = (await db.insert(s.providerInstances).values({ provider: 'seerr', name: tag, baseUrl: 'https://fixture.invalid' }).returning()) as [typeof seerr];
  ann = await person('Ann', 'user', '42', SeerrPermission.CREATE_ISSUES);
  sol = await person('Sol', 'user');
  pip = await person('Pip', 'user');
  boss = await person('Morgan', 'admin', '1', fake.permissions[1]);
  show = (await ingestMetadata({ provider: 'tmdb', externalId: '1994000001', kind: 'show', title: 'Winterkeep' })).id;
  season = (await ingestMetadata({ provider: 'tmdb', externalId: '1994000001:season:4', kind: 'season', title: 'Season 4', seasonNumber: 4 }, { showId: show })).id;
  episode = (await ingestMetadata({ provider: 'tmdb', externalId: '1994000001:season:4:episode:4', kind: 'episode', title: 'Ice', seasonNumber: 4, episodeNumber: 4 }, { showId: show, seasonId: season })).id;
  movie = (await ingestMetadata({ provider: 'tmdb', externalId: '1994000002', kind: 'movie', title: 'Low Sun', runtimeMinutes: 100 })).id;
  const [work] = await db.insert(s.works).values({ category: 'game', kind: 'game' }).returning();
  game = work!.id;
  await db.insert(s.games).values({ id: game, title: 'Emberline' });
  const value = { ...await getConfig(), enableRequests: true, experimentalGaming: true };
  await db.insert(s.systemSettings).values({ key: 'coast', value }).onConflictDoUpdate({ target: s.systemSettings.key, set: { value } });
});
beforeEach(async () => {
  if (!enabled) return;
  await getSql()`delete from title_reports`;
  await getSql()`delete from notifications`;
  await getSql()`delete from outbox_actions`;
  await getSql()`delete from friendships`;
  Object.assign(fake, { issues: [], calls: [], known: true, copies: { status: 5, requests: [] } });
});
afterAll(async () => {
  if (!enabled) return;
  for (const who of [ann, sol, pip, boss]) await getDb().delete(s.users).where(eq(s.users.id, who.user.id));
  for (const id of [show, movie, game]) await getDb().delete(s.works).where(eq(s.works.id, id));
});

run('an episode stands under its show, and there is a way to say where', async () => {
  const about = await reportAbout(ann.user, episode);
  expect(about).toMatchObject({ item: { title: 'Winterkeep' }, category: 'screen', keeper: 'Morgan', known: [] });
  expect(about.wheres).toEqual([{ id: episode, season: 4, episode: 4 }, { id: season, season: 4 }, { id: show }]);
  expect((await reportAbout(ann.user, show)).wheres).toEqual([{ id: show }]);
  await getSql()`insert into tracking_state(user_id, media_id, watched, last_watched_at) values(${ann.user.id}, ${episode}, true, now())`;
  expect((await reportAbout(ann.user, show)).wheres.map(({ id }) => id)).toEqual([show, season, episode]);
  await getSql()`delete from tracking_state`;
  await expect(report(ann.user, { id: movie, about: 'pages', sign: 'missing' })).rejects.toMatchObject({ status: 400 });
  await expect(report(ann.user, { id: movie, about: 'other', sign: 'own-words' })).rejects.toMatchObject({ status: 400 });
});

run('the same problem is one line, and names are only for whoever may see them', async () => {
  const { id } = await report(ann.user, { id: episode, about: 'subtitles', sign: 'early-late', words: 'About three seconds', moment: 1452.7 }, 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Safari/604.1');
  expect(await report(sol.user, { id: episode, about: 'subtitles', sign: 'early-late' })).toEqual({ id, joined: true });
  // Elsewhere in the show it is another one, and so are words of one's own.
  expect((await report(sol.user, { id: show, about: 'subtitles', sign: 'early-late' })).id).not.toBe(id);
  const [first] = (await waitingReports(boss.user)).reports;
  expect(first).toMatchObject({ id, many: 2, moment: 1452, season: 4, episode: 4, part: episode, stage: 'told', mine: false, people: [{ name: 'Ann' }, { name: 'Sol' }] });
  const known = (await reportAbout(pip.user, episode)).known.find((one) => one.id === id)!;
  expect(known).toMatchObject({ many: 2, people: [], mine: false });
  await friends(pip, ann);
  expect((await reportAbout(pip.user, episode)).known.find((one) => one.id === id)!.people.map(({ name }) => name)).toEqual(['Ann']);
  // What was said is for whoever has it, and for whoever looks after it.
  await expect(oneReport(pip.user, id)).rejects.toMatchObject({ status: 404 });
  await expect(waitingReports(pip.user)).rejects.toMatchObject({ status: 403 });
  await step(pip.user, id, { action: 'join' });
  expect((await oneReport(pip.user, id)).lines).toMatchObject([{ text: 'About three seconds', mine: false, from: { name: 'Ann' } }]);
  expect((await oneReport(sol.user, id)).lines[0]!.from).toBeUndefined();
  expect((await oneReport(sol.user, id)).facts).toBeUndefined();
  expect((await oneReport(boss.user, id)).facts).toMatchObject({ device: 'Safari on iPhone' });
  await step(pip.user, id, { action: 'leave' });
  await expect(oneReport(pip.user, id)).rejects.toMatchObject({ status: 404 });
});

run('told, looked at, fixed, still wrong, and right again', async () => {
  const { id } = await report(ann.user, { id: game, about: 'other', sign: 'achievements' });
  await report(sol.user, { id: game, about: 'other', sign: 'achievements' });
  expect(await notes(boss)).toEqual([{ kind: 'report-told', title: 'Something is wrong with Emberline', body: 'Ann: Achievements don’t match' }]);
  for (const action of ['look', 'fixed', 'back'] as const) await expect(step(ann.user, id, { action })).rejects.toMatchObject({ status: 403 });
  await expect(step(pip.user, id, { action: 'say', text: 'Hello' })).rejects.toMatchObject({ status: 404 });
  await expect(step(ann.user, id, { action: 'good' })).rejects.toMatchObject({ status: 409 });
  await step(boss.user, id, { action: 'look', text: 'On it' });
  expect(await notes(ann)).toEqual([{ kind: 'report', title: 'Morgan about Emberline', body: 'On it' }]);
  await step(sol.user, id, { action: 'say', text: 'Thanks' });
  // Ann and Sol don't know each other.
  expect(await notes(ann)).toEqual([{ kind: 'report', title: 'Somebody about Emberline', body: 'Thanks' }]);
  await step(boss.user, id, { action: 'fixed' });
  expect(await notes(sol)).toEqual([{ kind: 'report', title: 'Is Emberline right again?', body: 'Morgan says it’s fixed' }]);
  expect(await notes(boss)).toEqual([]);
  expect((await ownReports(ann.user)).reports).toMatchObject([{ stage: 'fixed', by: 'Morgan' }]);
  await step(ann.user, id, { action: 'wrong' });
  expect(await notes(boss)).toEqual([{ kind: 'report-told', title: 'Emberline is still wrong', body: 'Ann: Achievements don’t match' }]);
  await step(boss.user, id, { action: 'fixed' });
  await step(sol.user, id, { action: 'good' });
  expect((await waitingReports(boss.user)).reports).toEqual([]);
  expect((await oneReport(ann.user, id)).stage).toBe('good');
  await step(ann.user, id, { action: 'wrong' });
  await step(boss.user, id, { action: 'no', text: 'That’s how it was made' });
  expect((await oneReport(ann.user, id))).toMatchObject({ stage: 'no', reason: 'That’s how it was made' });
  expect(await notes(ann)).toEqual([{ kind: 'report', title: 'Emberline stays as it is', body: 'That’s how it was made' }]);
  // Nothing about a game goes to Seerr.
  expect(await carry()).toBe(0);
});

run('taken back before Seerr heard of it, nothing is left', async () => {
  const { id } = await report(ann.user, { id: movie, about: 'picture', sign: 'stutters' });
  const [job] = await getSql()<{ later: boolean }[]>`select next_attempt_at > now() + interval '10 seconds' as later from outbox_actions where kind = 'seerr.report'`;
  expect(job!.later).toBe(true);
  expect(await step(ann.user, id, { action: 'leave' })).toEqual({ gone: true });
  expect(await notes(boss)).toEqual([]);
  await carry();
  expect(fake.calls).toEqual([]);
});

run('a report of an episode is an issue in Seerr, and both stay in step', async () => {
  const { id } = await report(ann.user, { id: episode, about: 'subtitles', sign: 'early-late', words: 'About three seconds', moment: 1452 }, 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) Version/18.0 Safari/604.1');
  expect((await oneReport(boss.user, id)).facts!.seerr).toBe('soon');
  await carry();
  expect(fake.issues).toMatchObject([{ issueType: 3, problemSeason: 4, problemEpisode: 4, createdBy: { id: 42 }, comments: [{ message: 'Subtitles: too early or too late\nAbout three seconds\nAt 24:12, On Safari on iPad' }] }]);
  expect((await oneReport(boss.user, id)).facts!.seerr).toBe('yes');
  // Whoever has rights there says it themselves, for everyone else it is passed on.
  await step(boss.user, id, { action: 'look', text: 'On it' });
  await step(sol.user, id, { action: 'join' });
  await step(sol.user, id, { action: 'say', text: 'Same here' });
  await carry();
  expect(fake.issues[0]!.comments.slice(1).map(({ message, user }) => [user.id, message])).toEqual([[1, 'On it'], [1, 'Somebody else who has this: Same here']]);
  // Doing it again changes nothing.
  const calls = fake.calls.length;
  await executeReport({ id: '', userId: ann.user.id, connectionId: ann.connection!.id, accountGeneration: ann.connection!.accountGeneration, kind: 'seerr.report', payload: { reportId: id }, attempts: 1, correlationId: '' }, resolve, reader);
  expect(fake.calls).toHaveLength(calls);
  // What is said and done there comes here.
  fake.comment(fake.issues[0]!, 1, 'New subtitles are in');
  Object.assign(fake.issues[0]!, { status: 2, modifiedBy: { id: 1 }, updatedAt: fake.now() });
  expect(await followIssues(Date.now() + 1e7, reader)).toBe(1);
  expect(await followIssues(Date.now() + 2e7, reader)).toBe(0);
  const now = await oneReport(ann.user, id);
  expect(now).toMatchObject({ stage: 'fixed', by: 'Morgan' });
  expect(now.lines.map(({ text }) => text)).toEqual(['About three seconds', 'On it', 'Same here', 'New subtitles are in']);
  expect(await notes(ann)).toEqual([{ kind: 'report', title: 'Is Winterkeep right again?', body: 'Morgan says it’s fixed' }]);
  // Still wrong opens it again there, and the last word closes it.
  await step(ann.user, id, { action: 'wrong' });
  await carry();
  expect(fake.issues[0]).toMatchObject({ status: 1, modifiedBy: { id: 42 } });
  await step(boss.user, id, { action: 'fixed' });
  await carry();
  expect(fake.issues[0]).toMatchObject({ status: 2, modifiedBy: { id: 1 } });
  // Removed there, it stays here, and no second one is made.
  fake.issues.length = 0;
  await step(ann.user, id, { action: 'wrong' });
  await carry();
  await step(boss.user, id, { action: 'look' });
  await carry();
  expect(fake.issues).toEqual([]);
  expect(await oneReport(boss.user, id)).toMatchObject({ stage: 'looking', facts: { seerr: 'no' } });
});

run('without rights or a record in Seerr a report is only here', async () => {
  await report(sol.user, { id: movie, about: 'sound', sign: 'no-sound' });
  expect(await carry()).toBe(0);
  fake.known = false;
  const { id } = await report(ann.user, { id: show, about: 'picture', sign: 'looks-bad' });
  await carry();
  expect(fake.issues).toEqual([]);
  expect((await oneReport(boss.user, id)).facts!.seerr).toBe('no');
  await step(boss.user, id, { action: 'look' });
  expect(await carry()).toBe(0);
});

run('another copy only goes ahead when it can be asked for again', async () => {
  const { id } = await report(ann.user, { id: movie, about: 'picture', sign: 'wrong-one' });
  expect((await oneReport(boss.user, id)).copies).toBe(true);
  await expect(anotherCopy(ann.user, id, resolve)).rejects.toMatchObject({ status: 403 });
  fake.copies.requests = [{ id: 5, status: 2 }];
  await expect(anotherCopy(boss.user, id, resolve)).rejects.toMatchObject({ status: 409 });
  expect(fake.calls).toEqual([]);
  fake.copies.requests = [{ id: 5, status: 5 }];
  await anotherCopy(boss.user, id, resolve);
  expect(fake.calls).toEqual(['1 DELETE /media/7/file?is4k=false', '1 POST /request']);
  expect(await oneReport(ann.user, id)).toMatchObject({ stage: 'looking', lines: [{ text: 'Getting another copy' }] });
  expect(await reportLinks(boss.user, id, reader)).toMatchObject({ arr: { name: 'Radarr', url: 'https://radarr.invalid/movie/7' }, seerr: 'https://fixture.invalid/movie/1994000002' });
  await expect(reportLinks(ann.user, id, reader)).rejects.toMatchObject({ status: 403 });
});

run('a special can only be named in the words', () => {
  expect(messageOf({ category: 'screen', about: 'other', sign: 'own-words', season: 0, episode: 3, moment: null, device: null }, 'It ends too early')).toBe('It ends too early\nSpecial 3');
});
