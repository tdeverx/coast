import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import { createServer, type Server } from 'node:net';
import { eq, sql } from 'drizzle-orm';
import { closeDb, getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { getConfig } from '../src/lib/server/config';
import { track } from '../src/lib/core/tracking/service.server';
import { emailKinds, type EmailChoices } from '../src/lib/emails/model';
import { emailRound, emailState } from '../src/lib/server/emails/round.server';
import { updateUserSettings, type SessionUser } from '../src/lib/server/auth';
import { fresh } from '../src/lib/server/automations/store.server';
import { broadcast, broadcastEmails } from '../src/lib/server/notifications';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const [owner, me, ana, theo, jellyfin, link, show, season] = Array.from({ length: 8 }, () => crypto.randomUUID()) as string[];
const admin = { id: owner, username: 'morgan', role: 'admin', owner: true, settings: {} } as unknown as SessionUser;
const db = () => getDb(), from = (minutes: number) => new Date(Date.now() + minutes * 60_000);
/** What a mail server was handed, and what it says to a letter. */
type Letter = { to: string; subject: string; text: string; raw: string };
let letters: Letter[] = [], says = { to: '250 ok', letter: '250 ok' }, server: Server;
const words = (text: string, joined = false) => { const bytes = text.replace(/=\r?\n/g, ''); return Buffer.from((joined ? bytes.replaceAll('_', ' ') : bytes).replace(/=([0-9A-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16))), 'latin1').toString('utf8'); };
const decoded = (line: string) => line.replace(/\?=\s+=\?UTF-8\?[QB]\?/gi, '').replace(/=\?UTF-8\?([QB])\?(.*?)\?=/gi, (_, how, text) => (how.toUpperCase() === 'B' ? Buffer.from(text, 'base64').toString() : words(text, true)));
function took(to: string, raw: string) {
  const subject = decoded(/^Subject: ((?:.|\r\n[ \t])*)/m.exec(raw)![1]!.replace(/\r\n[ \t]/g, ' ')), [, how, plain] = /Content-Type: text\/plain[^]*?Content-Transfer-Encoding: (\S+)\r\n\r\n([^]*?)\r\n--/.exec(raw)!;
  const text = (how === 'base64' ? Buffer.from(plain!, 'base64').toString() : words(plain!)).replaceAll('\r\n', '\n').trim();
  letters.push({ to, subject, raw, text });
}
const mailServer = () => createServer((socket) => {
  let to = '', body: string | undefined, rest = '';
  socket.write('220 mail.example\r\n'); socket.on('error', () => {});
  socket.on('data', (data) => {
    rest += data.toString('latin1');
    for (let end; (end = rest.indexOf('\r\n')) >= 0;) {
      const line = rest.slice(0, end); rest = rest.slice(end + 2);
      if (body !== undefined) { if (line !== '.') { body += `${line.replace(/^\.\./, '.')}\r\n`; continue; } if (says.letter.startsWith('2')) took(to, body); body = undefined; socket.write(`${says.letter}\r\n`); continue; }
      const verb = line.slice(0, 4).toUpperCase();
      if (verb === 'RCPT') { to = /<(.*)>/.exec(line)![1]!; socket.write(`${says.to}\r\n`); } else if (verb === 'DATA') { body = ''; socket.write('354 go\r\n'); } else if (verb === 'QUIT') socket.end('221 bye\r\n'); else socket.write('250 ok\r\n');
    }
  });
});
/** Where it is evening right now, so what comes once a day is due. */
const evening = (() => { const away = 19 - new Date().getUTCHours(), hours = away > 14 ? away - 24 : away; return `Etc/GMT${hours > 0 ? '-' : '+'}${Math.abs(hours)}`; })();
/** Turned on two days ago. */
const choose = async (who: string, emails: EmailChoices, since = from(-2 * 1440)) => { const all = Object.fromEntries([...emailKinds, 'news'].map((kind) => [kind, since.toISOString()])); await db().execute(sql`update users set settings=settings||${JSON.stringify({ emails, emailsSince: all, timeZone: evening })}::jsonb where id=${who}::uuid`); };
let items = 0;
async function title(name: string, { kind = 'movie' as 'movie' | 'episode', number = 1, here = true, arrived = from(-60) } = {}) {
  const id = crypto.randomUUID();
  await db().insert(s.media).values({ id, kind, title: name, year: 2021, runtimeMinutes: 101 });
  if (kind === 'episode') await db().insert(s.episodes).values({ mediaId: id, showId: show!, seasonId: season!, seasonNumber: 1, episodeNumber: number, runtimeMinutes: 42 });
  if (here) { const [item] = await db().insert(s.providerItems).values({ instanceId: jellyfin!, externalId: `item-${++items}`, mediaId: id, kind, arrivedAt: arrived }).returning(); await db().insert(s.availability).values({ userId: me!, connectionId: link!, mediaId: id, providerItemId: item!.id, state: 'available' }); }
  return id;
}
/** One round, and what came of it. */
const round = async (now?: Date) => { letters = []; await emailRound(now); return letters.map(({ subject }) => subject); };

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  process.env.ORIGIN = 'https://watch.example';
  server = mailServer(); await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
  await db().insert(s.users).values([[owner, 'morgan'], [me, 'rowan'], [ana, 'ana'], [theo, 'theo']].map(([id, username]) => ({ id: id!, username: username!, email: `${username}@watch.example`, role: id === owner ? 'admin' as const : 'user' as const, owner: id === owner, settings: { features: { social: true, planning: true, parties: true, requests: true, newInterface: true }, social: { audience: 'friends' } } as never })));
  await db().insert(s.accountSecurity).values([owner, me].map((userId) => ({ userId: userId!, confirmedEmail: `${userId === me ? 'rowan' : 'morgan'}@watch.example` }))).onConflictDoUpdate({ target: s.accountSecurity.userId, set: { confirmedEmail: sql`excluded.confirmed_email` } });
  const value = { host: '127.0.0.1', port: (server.address() as { port: number }).port, security: 'none', username: '', password: null, from: 'coast@watch.example' };
  await db().insert(s.systemSettings).values([{ key: 'mail', value }, { key: 'coast', value: { ...await getConfig(), experimentalParties: true, experimentalPlanning: true, experimentalBooks: true } }]).onConflictDoUpdate({ target: s.systemSettings.key, set: { value: sql`excluded.value` } });
  await db().insert(s.providerInstances).values({ id: jellyfin!, provider: 'jellyfin', name: 'Home', baseUrl: 'http://media.example' });
  await db().insert(s.providerConnections).values({ id: link!, userId: me!, instanceId: jellyfin!, status: 'connected' });
  await db().insert(s.media).values([{ id: show!, kind: 'show', title: 'Keepers' }, { id: season!, kind: 'season', title: 'Season 1' }]);
  await db().insert(s.shows).values({ mediaId: show! }); await db().insert(s.seasons).values({ mediaId: season!, showId: show!, seasonNumber: 1 });
  // Was there when Coast began to keep when something came.
  await title('Old one', { arrived: from(-60 * 24 * 60) });
  const [a, b] = [me!, ana!].sort(), [c, d] = [me!, theo!].sort();
  await db().insert(s.friendships).values([{ userA: a!, userB: b!, requestedBy: ana!, state: 'accepted' }, { userA: c!, userB: d!, requestedBy: theo!, state: 'pending' }]);
});
beforeEach(async () => { if (process.env.COAST_DB_TEST !== '1') return; letters = []; says = { to: '250 ok', letter: '250 ok' }; await db().delete(s.emailSends); await choose(owner!, {}); await choose(me!, {}); });
afterAll(async () => { server?.close(); if (process.env.COAST_DB_TEST === '1') await closeDb(); });

run('nobody gets one before they chose it, and nothing from before is told', async () => {
  await db().execute(sql`update users set settings=settings-'emails'-'emailsSince'`);
  expect(await round()).toEqual([]);
  await updateUserSettings({ id: me, username: 'rowan', role: 'user', settings: {} } as unknown as SessionUser, { emails: { kinds: ['tips', 'friends'] } });
  const [{ settings }] = await db().select({ settings: s.users.settings }).from(s.users).where(eq(s.users.id, me!)) as unknown as [{ settings: { emails: EmailChoices; emailsSince: Record<string, string> } }];
  expect(settings.emails.kinds).toEqual(['friends', 'tips']); expect(Object.keys(settings.emailsSince).sort()).toEqual(['friends', 'tips']);
  expect(await round()).toEqual([]);
});
run('a friend who asks is told once, only to an address that is confirmed', async () => {
  await choose(me!, { kinds: ['friends'] });
  await db().update(s.accountSecurity).set({ confirmedEmail: null }).where(eq(s.accountSecurity.userId, me!));
  expect(await round()).toEqual([]); expect(await emailState({ id: me } as SessionUser)).toEqual({ state: 'confirm' });
  await db().update(s.accountSecurity).set({ confirmedEmail: 'rowan@watch.example' }).where(eq(s.accountSecurity.userId, me!));
  expect(await emailState({ id: me } as SessionUser)).toEqual({ state: 'ready' });
  expect(await round()).toEqual(['theo wants to be friends']);
  expect(letters[0]!.to).toBe('rowan@watch.example');
  expect(letters[0]!.text).toBe('theo wants to be friends\n\nYou can say yes or no in Coast.\n\nAnswer theo: https://watch.example/for-you?friends=true\n\nCoast on watch.example\n\nChoose your emails: https://watch.example/settings/notifications');
  expect(letters[0]!.raw).toContain('List-Unsubscribe: <https://watch.example/settings/notifications>');
  expect(await round()).toEqual([]);
});
run('a mail server that is away is tried again, and one that won’t have it holds up nobody else', async () => {
  await choose(me!, { kinds: ['friends', 'access'] }); await db().insert(s.accessAsks).values({ userId: me!, right: 'libraries', value: 'all', settledAt: from(-5), settledBy: owner!, granted: true });
  says.letter = '451 later';
  expect(await round()).toEqual([]);
  const rows = await db().select().from(s.emailSends); expect(rows.map(({ state, attempts }) => `${state} ${attempts}`).sort()).toEqual(['waiting 0', 'waiting 1']);
  says.letter = '250 ok'; expect((await round()).length).toBe(1);
  await db().update(s.emailSends).set({ nextAt: from(-1) }).where(eq(s.emailSends.state, 'waiting'));
  expect((await round()).length).toBe(1); expect((await db().select().from(s.emailSends)).every(({ state }) => state === 'sent')).toBe(true);
  await db().delete(s.emailSends); says.to = '550 nobody here'; await round();
  expect((await db().select().from(s.emailSends)).map(({ attempts }) => attempts)).toEqual([1, 1]);
  await db().delete(s.accessAsks);
});
run('what was settled before it went out isn’t told, and neither is what they turned off', async () => {
  await choose(me!, { kinds: ['friends'] }); says.letter = '451 later'; await round(); says.letter = '250 ok';
  await db().update(s.emailSends).set({ nextAt: from(-1) }); await choose(me!, { kinds: ['tips'] });
  expect(await round()).toEqual([]); expect((await db().select().from(s.emailSends))[0]!.state).toBe('dropped');
});
run('a party with a book on is told too', async () => {
  await choose(me!, { kinds: ['parties'] });
  const [{ id }] = await db().insert(s.works).values({ category: 'book', kind: 'book' }).returning({ id: s.works.id }) as [{ id: string }];
  await db().insert(s.readingWorks).values({ id, provider: 'openlibrary', externalId: 'low-water', sourceUrl: 'https://books.test', kind: 'book', title: 'Low Water' });
  const [plan] = await db().insert(s.mediaPlans).values({ userId: ana!, workId: id, startsAt: from(26 * 60), party: true, titles: [id] }).returning();
  await db().insert(s.mediaPlanGuests).values([{ planId: plan!.id, userId: me! }, { planId: plan!.id, userId: theo! }]);
  const [asked] = await round(); expect(asked).toStartWith('ana planned a party for '); expect(letters[0]!.text).toContain('Low Water'); expect(letters[0]!.raw).not.toContain('/media/');
  await db().update(s.mediaPlans).set({ startsAt: from(58), createdAt: from(-300) }).where(eq(s.mediaPlans.id, plan!.id));
  await db().update(s.mediaPlanGuests).set({ answer: 'yes' }).where(eq(s.mediaPlanGuests.userId, me!));
  expect(await round()).toEqual(['Low Water starts in 1 hour']);
  await db().delete(s.mediaPlans);
});

run('a planned party is told when someone is asked, and an hour before to who comes', async () => {
  await choose(me!, { kinds: ['parties'] });
  const movie = await title('Night Ferry'), [plan] = await db().insert(s.mediaPlans).values({ userId: ana!, workId: movie, startsAt: from(26 * 60), party: true, titles: [movie] }).returning();
  await db().insert(s.mediaPlanGuests).values([{ planId: plan!.id, userId: me! }, { planId: plan!.id, userId: theo! }]);
  const [asked] = await round(); expect(asked).toStartWith('ana planned a party for '); expect(letters[0]!.text).toContain('theo is invited too.'); expect(letters[0]!.text).toContain('Night Ferry'); expect(letters[0]!.text).toContain(`/planning?party=${plan!.id}`);
  await db().update(s.mediaPlans).set({ startsAt: from(58), createdAt: from(-300) }).where(eq(s.mediaPlans.id, plan!.id));
  expect(await round()).toEqual([]);
  await db().update(s.mediaPlanGuests).set({ answer: 'yes' }).where(eq(s.mediaPlanGuests.userId, me!));
  expect(await round()).toEqual(['Night Ferry starts in 1 hour']); expect(letters[0]!.text).toContain('With ana'); expect(await round()).toEqual([]);
  await db().delete(s.mediaPlans);
});
run('tips come once a day, all together', async () => {
  await choose(me!, { kinds: ['tips'] }); const [one, two] = [await title('Amber Route'), await title('Low Sun')];
  await db().insert(s.socialRecommendations).values({ senderId: ana!, recipientId: me!, workId: one });
  expect(await round()).toEqual(['ana thinks you’d like Amber Route']);
  await db().insert(s.socialRecommendations).values({ senderId: ana!, recipientId: me!, workId: two });
  expect(await round()).toEqual([]);
  await db().delete(s.emailSends); expect(await round()).toEqual(['2 tips from ana']); expect(letters[0]!.text).toContain('Low Sun, From ana, 1 h 41 min');
  await db().delete(s.socialRecommendations);
});
run('a friend who is catching up is told at 2 episodes behind', async () => {
  await choose(me!, { kinds: ['near'] });
  const all = []; for (let number = 1; number <= 5; number++) all.push(await title(`Part ${number}`, { kind: 'episode', number, arrived: from(-60 * 24 * 60) }));
  await db().insert(s.trackingState).values([...all.slice(0, 4).map((mediaId) => ({ userId: me!, mediaId, watched: true })), { userId: ana!, mediaId: all[0]!, watched: true }]);
  await db().insert(s.trackingEvents).values({ userId: ana!, mediaId: all[0]!, action: 'watch' });
  expect(await round()).toEqual([]);
  await db().insert(s.trackingState).values({ userId: ana!, mediaId: all[1]!, watched: true });
  expect(await round()).toEqual(['ana is catching up on Keepers']); expect(letters[0]!.text).toContain('Season 1, episode 5'); expect(letters[0]!.text).toContain('ana has 2 to go'); expect(await round()).toEqual([]);
});
run('requests that are answered together are one email, and one that is ready isn’t called approved first', async () => {
  await choose(me!, { kinds: ['requests', 'later'] }); const all = [await title('Saltglass'), await title('Emberline'), await title('Understory', { here: false }), await title('Kept one')];
  const ask = { userId: me!, instanceId: jellyfin!, answeredBy: owner!, answeredAt: from(-4), updatedAt: from(-4) };
  await db().insert(s.mediaRequests).values([{ ...ask, mediaId: all[0]!, state: 'available', readyAt: from(-4) }, { ...ask, mediaId: all[1]!, state: 'available', readyAt: from(-5) }, { ...ask, mediaId: all[2]!, state: 'declined', declineReason: 'Not on any service yet' }]);
  // Asked for is told as that, and not as kept for later too.
  await db().insert(s.trackingState).values([{ userId: me!, mediaId: all[3]!, watchlist: true }, { userId: me!, mediaId: all[0]!, watchlist: true }]);
  expect((await round()).sort()).toEqual(['2 of your requests are ready', 'Kept one is here', 'Understory has to wait']);
  expect(letters.find(({ subject }) => subject.startsWith('Under'))!.text).toContain('“Not on any service yet”'); expect(await round()).toEqual([]);
  await db().delete(s.mediaRequests); await db().delete(s.trackingState).where(eq(s.trackingState.mediaId, all[0]!));
});
run('access, services and homes are told while they still count', async () => {
  await choose(me!, { kinds: ['access', 'accounts', 'homes'] });
  await db().update(s.users).set({ membershipExpiresAt: from(5 * 1440) }).where(eq(s.users.id, me!));
  await db().insert(s.accessAsks).values({ userId: me!, right: 'libraries', value: 'all', settledAt: from(-1), settledBy: owner!, granted: true });
  await db().insert(s.notifications).values({ userId: me!, kind: 'external-action', title: 'Check your Trakt connection', sourceKey: 'outbox:cause:trakt:account:provider.authentication' });
  await db().insert(s.homeInvitations).values({ ownerId: ana!, memberId: me!, expiresAt: from(7 * 1440) });
  const all = await round(); expect(all.length).toBe(4); expect(all).toContain('Trakt signed you out'); expect(all).toContain('You can play on Coast now'); expect(all).toContain('ana asks you to join their home'); expect(all.some((one) => one.startsWith('Your access to Coast ends on '))).toBe(true);
  expect(await round()).toEqual([]);
  // The last day is told again.
  await db().update(s.users).set({ membershipExpiresAt: from(20 * 60) }).where(eq(s.users.id, me!)); expect((await round())[0]).toStartWith('Your access to Coast ends ');
  await db().update(s.users).set({ membershipExpiresAt: null }).where(eq(s.users.id, me!)); await db().delete(s.homeInvitations); await db().delete(s.accessAsks); await db().delete(s.notifications);
});
run('whoever runs it writes to everybody, and by email to who wants that', async () => {
  expect(await broadcastEmails(admin)).toEqual({ mailed: 0 }); await choose(me!, { kinds: ['notices'] }); expect(await broadcastEmails(admin)).toEqual({ mailed: 1 });
  const movie = await title('Glasshouse Nine'); await broadcast(admin, { title: 'A quiet evening', body: 'New <things> tonight.', level: 'normal', locked: false, email: true, picks: [movie] });
  expect(await round()).toEqual(['A quiet evening']); expect(letters[0]!.text).toContain('From morgan, who runs it.'); expect(letters[0]!.text).toContain('Glasshouse Nine'); expect(letters[0]!.raw).not.toContain('<things>=');
  await broadcast(admin, { title: 'Only here', body: '', level: 'normal', locked: false }); expect(await round()).toEqual([]);
  await db().delete(s.notifications);
});
run('an own automation says it with its title', async () => {
  await choose(me!, { kinds: ['automations'] }); const movie = await title('Paper Astronomers');
  await db().insert(s.notifications).values([{ userId: me!, kind: 'automation', title: 'A new one for Sunday', body: 'Paper Astronomers', sourceKey: 'automation:a:b', data: { workId: movie } as never }, { userId: me!, kind: 'automation', title: 'X was declined', sourceKey: 'automation:a:c' }]);
  expect(await round()).toEqual(['A new one for Sunday']); expect(letters[0]!.text).toContain('Open Paper Astronomers'); await db().delete(s.notifications);
});
run('admins hear who waits once a day, and what is broken after an hour and once it works', async () => {
  await choose(me!, { kinds: ['waiting', 'trouble'] }); await choose(owner!, { kinds: ['waiting', 'trouble'] });
  await db().insert(s.accessAsks).values({ userId: ana!, right: 'requests', value: 'all', createdAt: from(-30) });
  const key = 'admin-attention:service:trakt'; await db().insert(s.notifications).values({ userId: owner!, kind: 'external-action', title: 'Trakt · Reading history needs review', body: 'It said no.', sourceKey: key, createdAt: from(-20) });
  expect(await round()).toEqual(['ana waits for you']); expect(letters[0]!.to).toBe('morgan@watch.example');
  await db().update(s.notifications).set({ createdAt: from(-70) }); expect(await round()).toEqual(['Trakt needs you']); expect(letters[0]!.text).toContain('“Reading history” doesn’t work right now.');
  expect(await round()).toEqual([]);
  // Put away is not solved.
  await db().update(s.notifications).set({ dismissedAt: new Date() }); expect(await round()).toEqual([]);
  await db().delete(s.notifications); expect(await round()).toEqual(['Trakt works again']); expect(await round()).toEqual([]);
  await db().delete(s.accessAsks);
});
run('the newsletter has everything in it, once, and none comes when nothing happened', async () => {
  await db().delete(s.trackingEvents); await choose(me!, { news: 'week' }, from(-30 * 1440));
  // Earlier examples arrived relative to the wall clock. Keep them outside
  // this issue, including when the test runs on a Wednesday or Thursday.
  const old = from(-14 * 1440);
  await db().update(s.providerItems).set({ arrivedAt: old }).where(eq(s.providerItems.instanceId, jellyfin!));
  // After the next Friday afternoon, in every zone `evening` can be.
  const friday = new Date(); friday.setUTCDate(friday.getUTCDate() + ((5 - friday.getUTCDay() + 7) % 7) + (friday.getUTCDay() === 5 ? 7 : 0)); friday.setUTCHours(30); const within = new Date(friday.getTime() - 3 * 86_400_000);
  const movie = await title('Hollow Tide', { arrived: within }), more = await title('Part 6', { kind: 'episode', number: 6, arrived: within });
  await db().insert(s.trackingEvents).values({ userId: me!, mediaId: movie, action: 'watch', occurredAt: within });
  await db().insert(s.ratings).values({ userId: ana!, mediaId: movie, value: 4.5, updatedAt: within });
  await db().insert(s.automations).values({ id: 'own-one', name: 'Unwatched', icon: 'eyeOff', steps: [{ id: 'keep-1', block: 'keep', set: { days: '14', last: '3', watched: 'keep-it' }, ways: [] }] });
  const paused = await title('Last Autumn', { arrived: old });
  await track(me!, { mediaId: paused, action: 'progress', positionSeconds: 1500, durationSeconds: 6000, occurredAt: from(-100 * 1440).toISOString() });
  const kept = await title('Earlier Choice', { arrived: old });
  for (const [i, mediaId] of [kept, await title('Newer Choice', { arrived: old }), await title('Latest Choice', { arrived: old })].entries()) {
    await track(me!, { mediaId, action: 'watchlist', value: true, occurredAt: from((i - 5) * 1440).toISOString() });
  }
  for (const mediaId of [paused, kept]) await track(me!, { mediaId, action: 'favourite', value: true });
  const [low] = await db().select().from(s.media).where(eq(s.media.title, 'Low Sun'));
  await db().insert(s.automationRuns).values({ automationId: 'own-one', key: 'one', state: 'asking', atStep: 'keep-1', about: { person: me, title: low!.id, since: { 'keep-1': new Date().toISOString() } } });
  fresh();
  const [subject] = await round(friday); expect(subject).toStartWith('Your week on Coast: Hollow Tide');
  const { text, raw } = letters[0]!; for (const part of ['2 hours, 1 movie, 0 episodes', 'New this week', 'Leaving soon', 'Low Sun, Nobody has watched it', 'Keep it: https://watch.example/for-you?notifications=true', 'Your shows', 'Keepers, Part 6, S1 E6', 'Loved by friends', 'Hollow Tide, ana, 4.5 out of 5']) expect(text).toContain(part);
  expect(text).not.toContain('Last Autumn');
  expect(text).not.toContain('Earlier Choice');
  expect(text).toContain('Latest Choice');
  expect(text).toContain('Newer Choice');
  expect(text.indexOf('Latest Choice')).toBeLessThan(text.indexOf('Newer Choice'));
  expect(text).not.toContain('Old one'); expect(raw).not.toContain('See all'); expect(more).toBeTruthy();
  expect(await round(friday)).toEqual([]);
  await db().delete(s.emailSends); await db().delete(s.automationRuns); await db().delete(s.providerItems); await db().delete(s.ratings); await db().delete(s.trackingEvents);
  expect(await round(friday)).toEqual([]); expect((await db().select().from(s.emailSends))[0]!.state).toBe('dropped');
});
