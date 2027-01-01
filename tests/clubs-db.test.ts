// A club from every side, against a real database: who sees what, what waits, who may change it, and what is left when people go.
import { beforeAll, expect, test } from 'bun:test';
import { rate } from '../src/lib/core/ratings/service.server';
import { chatInClub, clubChat, editChat, unchat } from '../src/lib/clubs/chat.server';
import { most, type ClubPage } from '../src/lib/clubs/model';
import { clubCommand, clubPage, clubsOf, startClub } from '../src/lib/clubs/service.server';
import { clubWords, editInClub, feelInClub, sayInClub, unsayInClub } from '../src/lib/clubs/words.server';
import { partyChoices, partyCommand, planParty, plannedParties } from '../src/lib/planning/parties.server';
import { streamAvatar } from '../src/lib/core/profile/avatar-storage.server';
import { getConfig } from '../src/lib/server/config';
import { contentRevision } from '../src/lib/server/content-revision.server';
import { getSql } from '../src/lib/server/db';
import { notificationInbox } from '../src/lib/server/notifications/inbox';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const [ana, ben, cleo, out] = Array.from({ length: 4 }, () => crypto.randomUUID()) as [string, string, string, string];
const [film, next, show, one, two, three] = Array.from({ length: 6 }, () => crypto.randomUUID()) as [string, string, string, string, string, string];
const person = (id: string) => ({ id, username: id, role: 'user', settings: {} }) as never;
const notes = async (id: string, kind: string) => (await notificationInbox(person(id))).items.filter((item) => item.kind === kind);
const act = (who: string, id: string, command: object) => clubCommand(who, id, command) as Promise<ClubPage>;
const saw = (who: string, work: string, watched = true) => getSql()`insert into tracking_state(user_id, media_id, watched, last_watched_at) values (${who}, ${work}, ${watched}, now()) on conflict(user_id, media_id) do update set watched = excluded.watched, last_watched_at = now()`;
const soon = () => new Date(Math.ceil(Date.now() / 3600000) * 3600000 + 5 * 3600000).toISOString();
/** Ana's, with Ben in it. */
async function pair(titles: string[] = []) {
  const { id } = await startClub(ana, { name: 'Pair', friends: [ben], titles });
  await act(ben, id, { action: 'answer', join: true });
  return id;
}

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql(), config = await getConfig(), on = { featurePermissions: { planning: true, parties: true }, features: { planning: true, parties: true } };
  await db`insert into system_settings(key,value) values('coast',${{ ...config, experimentalPlanning: true, experimentalParties: true }}::jsonb) on conflict(key) do update set value=excluded.value`;
  for (const [id, name] of [[ana, 'ana'], [ben, 'ben'], [cleo, 'cleo'], [out, 'out']]) await db`insert into users(id, username, settings) values (${id}, ${`club-${name}`}, ${on}::jsonb)`;
  // Ben and Cleo know only Ana.
  for (const friend of [ben, cleo]) await db`insert into friendships(user_a, user_b, requested_by, state) values (least(${ana}::uuid, ${friend}::uuid), greatest(${ana}::uuid, ${friend}::uuid), ${ana}, 'accepted')`;
  await db`insert into media(id, kind, title) values (${film}, 'movie', 'Night Ferry'), (${next}, 'movie', 'Salt Road'), (${show}, 'show', 'Lanterns'), (${one}, 'episode', 'One'), (${two}, 'episode', 'Two'), (${three}, 'episode', 'Three')`;
  await db`insert into movies(media_id) values (${film}), (${next})`;
  await db`insert into shows(media_id) values (${show})`;
  const season = crypto.randomUUID();
  await db`insert into media(id, kind, title) values (${season}, 'season', 'Season 1')`;
  await db`insert into seasons(media_id, show_id, season_number) values (${season}, ${show}, 1)`;
  for (const [at, id] of [one, two, three].entries()) await db`insert into episodes(media_id, show_id, season_id, season_number, episode_number) values (${id}, ${show}, ${season}, 1, ${at + 1})`;
});

run('only friends are asked, and until they join there is nothing to see', async () => {
  const club = await startClub(ana, { name: '  Late films ', friends: [ben], titles: [film] });
  expect(club).toMatchObject({ name: 'Late films', owns: true, runs: true, rounds: [{ title: { title: 'Night Ferry' } }] });
  expect(club.asked.map(({ id }) => id)).toEqual([ben]);
  await expect(startClub(ana, { name: 'X', friends: [out], titles: [] })).rejects.toMatchObject({ status: 403 });
  expect(await clubsOf(ben)).toMatchObject({ clubs: [], asks: [{ id: club.id, name: 'Late films', people: 1, by: { username: 'club-ana' } }] });
  for (const who of [ben, out]) {
    await expect(clubPage(who, club.id)).rejects.toMatchObject({ status: 404 });
    await expect(clubChat(who, club.id, 1)).rejects.toMatchObject({ status: 404 });
    await expect(clubWords(who, club.id, club.rounds[0]!.id, 1)).rejects.toMatchObject({ status: 404 });
    await expect(act(who, club.id, { action: 'suggest', workId: next })).rejects.toMatchObject({ status: 404 });
  }
  const [asked] = await notes(ben, 'club-invite');
  expect(asked).toMatchObject({ actor: { username: 'club-ana' }, club: { id: club.id, name: 'Late films' } });
  const joined = await act(ben, club.id, { action: 'answer', join: true });
  expect(joined).toMatchObject({ owns: false, runs: false });
  expect(joined.members.map(({ id, owner }) => [id, owner])).toEqual([[ana, true], [ben, false]]);
  expect(await notes(ben, 'club-invite')).toEqual([]);
  await expect(act(ben, club.id, { action: 'answer', join: true })).rejects.toMatchObject({ status: 404 });

  await act(ana, club.id, { action: 'ask', friends: [cleo] });
  expect(await clubCommand(cleo, club.id, { action: 'answer', join: false })).toEqual({ gone: true });
  await act(ana, club.id, { action: 'ask', friends: [cleo] });
  expect(await notes(cleo, 'club-invite')).toHaveLength(1);
});

run('everyone in it asks their own friends in, also without running it', async () => {
  // Cleo knows only Ana, and Ben looks after it.
  const { id } = await startClub(ben, { name: 'Further', friends: [ana], titles: [] });
  await expect(act(ana, id, { action: 'ask', friends: [cleo] })).rejects.toMatchObject({ status: 404 });
  expect(await act(ana, id, { action: 'answer', join: true })).toMatchObject({ runs: false, shared: false });
  await expect(act(ben, id, { action: 'ask', friends: [cleo] })).rejects.toMatchObject({ status: 403 });
  expect((await act(ana, id, { action: 'ask', friends: [cleo] })).asked.map((one) => one.id)).toEqual([cleo]);
  await expect(act(ana, id, { action: 'remove', person: cleo })).rejects.toMatchObject({ status: 403 });
  expect((await act(cleo, id, { action: 'answer', join: true })).members.map((one) => one.id)).toEqual([ben, ana, cleo]);
  await act(ben, id, { action: 'end' });
});

run('nobody is in more clubs than there can be, by joining either', async () => {
  const db = getSql();
  await db`delete from clubs`;
  const { id } = await startClub(ana, { name: 'One more', friends: [ben], titles: [] });
  const full = await db`insert into clubs(name, owner_id) select 'Full ' || n, ${ben}::uuid from generate_series(1, ${most.clubs}) n returning id`;
  for (const one of full) await db`insert into club_members(club_id, user_id, joined_at) values (${one.id}, ${ben}, now())`;
  await expect(act(ben, id, { action: 'answer', join: true })).rejects.toMatchObject({ status: 409 });
  await db`delete from clubs where id = ${full[0].id}`;
  const both = await Promise.allSettled([act(ben, id, { action: 'answer', join: true }), startClub(ben, { name: 'At once', friends: [], titles: [] })]);
  expect(both.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
  await db`delete from clubs where owner_id = ${ben} or id = ${id}`;
});

run('a club shows the pictures of who is in it, and nothing else of a closed profile', async () => {
  const hash = 'a'.repeat(64), back = 'b'.repeat(64), at = (one: string) => `/api/v1/profile/avatar/${cleo}/${one}`, db = getSql();
  const [{ settings }] = await db`select settings from users where id = ${cleo}`;
  await db`update users set settings = settings || ${{ profile: { avatar: at(hash), backgroundImage: at(back) } }}::jsonb where id = ${cleo}`;
  const sees = (viewer: string, one = hash) => streamAvatar(cleo, one, viewer).then(() => 'seen', (cause: Error) => (cause.message.includes('private') ? 'private' : 'let in'));
  // Being asked into the same one is enough, so it starts without any.
  await db`delete from clubs`;
  expect(await sees(ben)).toBe('private');
  const { id } = await startClub(ana, { name: 'Faces', friends: [ben, cleo], titles: [] });
  expect(await sees(ben)).toBe('private');
  await act(ben, id, { action: 'answer', join: true });
  // There is no file behind it here, so getting as far as looking for one is being let in.
  expect([await sees(ben), await sees(ben, back), await sees(out)]).toEqual(['let in', 'private', 'private']);
  await act(ana, id, { action: 'end' });
  expect(await sees(ben)).toBe('private');
  await db`update users set settings = ${settings}::jsonb where id = ${cleo}`;
});

run('what is said past where someone is never leaves the server', async () => {
  const id = await pair([show]);
  const track = (await clubPage(ana, id)).rounds[0]!.id;
  await saw(ana, one);
  const early = await sayInClub(ana, id, { track, body: 'About the first' });
  await saw(ana, two);
  const late = await sayInClub(ana, id, { track, body: 'SPOILER' });
  await sayInClub(ana, id, { track, body: 'SPOILER too', parentId: late.id });
  await saw(ben, one);

  const page = await clubPage(ben, id), [round] = page.rounds, said = await clubWords(ben, id, track, 1);
  expect(JSON.stringify([page, said, await clubsOf(ben)])).not.toContain('SPOILER');
  expect(round!.words.map(({ body }) => body)).toEqual(['About the first']);
  expect(round).toMatchObject({ waiting: 1, through: false, opens: { season: 1 } });
  expect(said).toMatchObject({ waiting: 1, more: false });
  await expect(sayInClub(ben, id, { track, body: 'What?', parentId: late.id })).rejects.toMatchObject({ status: 404 });
  await expect(feelInClub(ben, id, { kind: 'word', id: late.id, emoji: '❤️' })).rejects.toMatchObject({ status: 404 });
  // Nothing of it stands on the title itself, for friends outside the club.
  expect(await getSql()`select id from social_words where user_id = ${ana}`).toHaveLength(0);

  await feelInClub(ben, id, { kind: 'word', id: early.id, emoji: '❤️' });
  await sayInClub(ben, id, { track, body: 'Yes', parentId: early.id });
  expect(await notes(ana, 'club-reply')).toMatchObject([{ club: { id, name: 'Pair', track }, actor: { username: 'club-ben' } }]);
  await saw(ben, two);
  const reached = (await clubPage(ben, id)).rounds[0]!;
  expect(reached.waiting).toBe(0);
  expect(reached.words.map(({ body }) => body)).toContain('SPOILER');
  // Behind them now, so it is a place to go back to.
  expect(reached.behind.length).toBeGreaterThan(0);
  expect(reached.behind.every(({ count, last }) => count > 0 && !!last.body)).toBe(true);

  await expect(editInClub(ben, id, early.id, { body: 'Mine now' })).rejects.toMatchObject({ status: 404 });
  await unsayInClub(ana, id, early.id);
  const left = await clubWords(ben, id, track, 1);
  expect(left.words.map(({ body }) => body)).not.toContain('About the first');
  expect(left.words.map(({ body }) => body)).toContain('Yes');
});

run('answers stand below what they answer, in the order they were said', async () => {
  const id = await pair([film]), track = (await clubPage(ana, id)).rounds[0]!.id;
  const asked = await sayInClub(ana, id, { track, body: 'Who did it?' });
  for (const body of ['1', '2', '3', '4', '5', '6']) await sayInClub(ana, id, { track, body, parentId: asked.id });
  await sayInClub(ana, id, { track, body: 'Later' });
  expect((await clubWords(ana, id, track, 1)).words.map((word) => word.body)).toEqual(['Who did it?', '1', '2', '3', '4', '5', '6', 'Later']);
});

run('how far someone is and what they gave is only there while they share it', async () => {
  const id = await pair([show]), track = (await clubPage(ana, id)).rounds[0]!.id;
  const far = async (who: string) => (await clubPage(who, id)).rounds[0]!.far;
  expect((await far(ana)).map((one) => one.id).sort()).toEqual([ana, ben].sort());
  expect((await far(ana)).find((one) => one.id === ben)!.part).toBeCloseTo(2 / 3, 1);
  await rate(ben, { mediaId: show, value: 4 });
  await act(ana, id, { action: 'finish', track });
  const gave = async (who: string) => (await clubPage(who, id)).done[0]!.gave.map((one) => [one.id, one.stars]);
  expect(await gave(ana)).toEqual([[ben, 4]]);
  await act(ben, id, { action: 'show', on: false });
  expect(await gave(ana)).toEqual([]);
  expect(await gave(ben)).toEqual([[ben, 4]]);
  await act(ana, id, { action: 'begin', workId: show });
  expect((await far(ana)).map((one) => one.id)).toEqual([ana]);
  expect((await far(ben)).map((one) => one.id).sort()).toEqual([ana, ben].sort());
});

run('everyone suggests and votes, who runs it picks', async () => {
  const id = await pair();
  await act(ben, id, { action: 'suggest', workId: next, why: '  The water. ' });
  await act(ana, id, { action: 'suggest', workId: film });
  const both = await act(ana, id, { action: 'suggest', workId: next, why: 'Not mine to say' });
  expect(both.ideas.map(({ title, why, votes }) => [title.title, why, votes.length])).toEqual([['Salt Road', 'The water.', 2], ['Night Ferry', null, 1]]);
  const salt = both.ideas[0]!;
  expect((await act(ana, id, { action: 'vote', idea: salt.id, on: false })).ideas[0]!.votes).toHaveLength(1);
  for (const command of [{ action: 'begin', workId: next }, { action: 'rename', name: 'Mine' }, { action: 'end' }, { action: 'share', on: true }, { action: 'remove', person: ana }, { action: 'withdraw', idea: both.ideas[1]!.id }])
    await expect(act(ben, id, command)).rejects.toMatchObject({ status: command.action === 'withdraw' ? 404 : 403 });
  await act(ana, id, { action: 'share', on: true });
  const on = await act(ben, id, { action: 'begin', workId: next });
  expect(on.rounds.map(({ title, by }) => [title.title, by])).toEqual([['Salt Road', 'club-ben']]);
  expect(on.ideas.map(({ title }) => title.title)).toEqual(['Night Ferry']);
  expect(await notes(ana, 'club-news')).toMatchObject([{ club: { id }, media: { title: 'Salt Road' } }]);
  await expect(act(ana, id, { action: 'suggest', workId: next })).rejects.toMatchObject({ status: 409 });
  // An episode stands for its show.
  expect((await act(ana, id, { action: 'suggest', workId: one })).ideas.map(({ title }) => title.title)).toContain('Lanterns');
});

run('the group chat is for whoever is in it, and counts what is new', async () => {
  const id = await pair();
  const { id: line } = await chatInClub(ana, id, { body: 'Friday?' });
  expect((await clubsOf(ben)).clubs.find((club) => club.id === id)!.fresh).toBe(1);
  expect((await clubsOf(ana)).clubs.find((club) => club.id === id)!.fresh).toBe(0);
  await act(ben, id, { action: 'read' });
  expect((await clubsOf(ben)).clubs.find((club) => club.id === id)!.fresh).toBe(0);
  await feelInClub(ben, id, { kind: 'message', id: line, emoji: '🔥' });
  expect((await clubChat(ana, id, 1)).messages).toMatchObject([{ body: 'Friday?', mine: true, reactions: [{ emoji: '🔥', count: 1, mine: false }] }]);
  await expect(editChat(ben, id, line, { body: 'No' })).rejects.toMatchObject({ status: 404 });
  await unchat(ana, id, line);
  expect((await clubChat(ben, id, 1)).messages).toEqual([]);
});

run('an evening of a club is for everyone in it, friends or not', async () => {
  const id = await pair(), url = (who: string) => new URL(`http://coast/?club=${id}${who}`);
  await act(ana, id, { action: 'ask', friends: [cleo] });
  await act(cleo, id, { action: 'answer', join: true });
  expect((await partyChoices(ben, url(''))).friends.map((one) => one.id).sort()).toEqual([ana, cleo].sort());
  expect((await partyChoices(out, url(''))).friends).toEqual([]);
  const night = await planParty(ben, { titles: [film], friends: [ana, cleo], startsAt: soon(), club: id });
  expect(night.club).toEqual({ id, name: 'Pair' });
  await expect(planParty(ana, { titles: [film], friends: [ben], startsAt: soon(), club: crypto.randomUUID() })).rejects.toMatchObject({ status: 403 });
  await expect(planParty(ben, { titles: [film], friends: [out], startsAt: soon() })).rejects.toMatchObject({ status: 403 });
  // A no stays on the club's page, so it can be taken back there.
  await partyCommand(cleo, night.id, { action: 'answer', answer: 'no' });
  expect((await plannedParties(cleo)).map((one) => one.id)).toContain(night.id);
  await partyCommand(cleo, night.id, { action: 'answer', answer: 'yes' });
  await act(cleo, id, { action: 'leave' });
  expect((await plannedParties(cleo)).map((one) => one.id)).not.toContain(night.id);
  await act(ana, id, { action: 'ask', friends: [cleo] });
  await act(cleo, id, { action: 'answer', join: true });
  expect((await plannedParties(cleo)).map((one) => one.id)).toContain(night.id);
  // Who has parties or planning turned off is not put on one, where nobody could take them off again.
  await act(cleo, id, { action: 'leave' });
  await getSql()`update users set settings = settings || '{"features":{"parties":true,"planning":false}}' where id = ${cleo}`;
  await act(ana, id, { action: 'ask', friends: [cleo] });
  await act(cleo, id, { action: 'answer', join: true });
  expect((await plannedParties(ben)).find((one) => one.id === night.id)!.asked.map((one) => one.id)).toEqual([ana]);
  await getSql()`update users set settings = settings || '{"features":{"parties":true,"planning":true}}' where id = ${cleo}`;
});

run('who leaves takes their votes along, and the club goes on without its owner', async () => {
  const id = await pair([film]), track = (await clubPage(ana, id)).rounds[0]!.id;
  await sayInClub(ana, id, { track, body: 'Still here' });
  await act(ana, id, { action: 'suggest', workId: next });
  expect(await clubCommand(ana, id, { action: 'leave' })).toEqual({ gone: true });
  const left = await clubPage(ben, id);
  expect(left).toMatchObject({ owns: true, ideas: [] });
  expect(left.members.map((one) => one.id)).toEqual([ben]);
  expect((await clubWords(ben, id, track, 1)).words.map(({ body }) => body)).toEqual(['Still here']);
  await expect(clubPage(ana, id)).rejects.toMatchObject({ status: 404 });
  await clubCommand(ben, id, { action: 'leave' });
  expect(await getSql()`select id from clubs where id = ${id}`).toHaveLength(0);
});

run('it is handed over, and ended by who has it then', async () => {
  const id = await pair();
  await expect(act(ana, id, { action: 'hand', person: cleo })).rejects.toMatchObject({ status: 404 });
  await act(ana, id, { action: 'hand', person: ben });
  await expect(act(ana, id, { action: 'end' })).rejects.toMatchObject({ status: 403 });
  expect(await clubCommand(ben, id, { action: 'end' })).toEqual({ gone: true });
  await expect(clubPage(ben, id)).rejects.toMatchObject({ status: 404 });
});

run('whoever is turned off is not counted, and hides nothing behind them', async () => {
  const id = await pair([show]), track = (await clubPage(ana, id)).rounds[0]!.id, db = getSql();
  await act(ana, id, { action: 'ask', friends: [cleo] });
  await act(cleo, id, { action: 'answer', join: true });
  await db`delete from tracking_state where media_id in (${one}, ${two}, ${three})`;
  await saw(cleo, one); await saw(cleo, two);
  await sayInClub(cleo, id, { track, body: 'Further on' });
  await db`insert into club_messages(club_id, user_id, body, created_at) select ${id}, case when n > 51 then ${cleo}::uuid else ${ana}::uuid end, n::text, now() + n * interval '1 second' from generate_series(1, 53) n`;
  expect(await clubPage(ben, id)).toMatchObject({ fresh: 53, rounds: [{ waiting: 1 }] });
  await db`update users set disabled = true where id = ${cleo}`;
  expect(await clubPage(ben, id)).toMatchObject({ fresh: 51, rounds: [{ waiting: 0, opens: null }] });
  const chat = await clubChat(ben, id, 1);
  expect([chat.messages.length, chat.more, chat.messages.at(-1)!.body]).toEqual([50, true, '51']);
  await db`update users set disabled = false where id = ${cleo}`;
});

run('everyone in it sees a change come, and nobody else', async () => {
  await getSql()`delete from clubs`;
  const id = await pair([film]), track = (await clubPage(ana, id)).rounds[0]!.id, of = async (who: string) => (await contentRevision(who)).clubs;
  const [mine, others] = [await of(ben), await of(out)];
  await sayInClub(ana, id, { track, body: 'New' });
  const said = await of(ben);
  expect(said).not.toBe(mine);
  await chatInClub(ana, id, { body: 'New' });
  const chatted = await of(ben);
  expect(chatted).not.toBe(said);
  // How far someone gets and what they give it shows too, for as long as they share that.
  await saw(ana, film);
  const further = await of(ben);
  expect(further).not.toBe(chatted);
  await rate(ana, { mediaId: film, value: 4 });
  expect(await of(ben)).not.toBe(further);
  await act(ana, id, { action: 'show', on: false });
  const hidden = await of(ben);
  await saw(ana, film, false);
  expect(await of(ben)).toBe(hidden);
  expect(await of(out)).toBe(others);
});

run('over the network it is never kept, and an odd address is none', async () => {
  const { handler } = await import('../src/lib/server/api/index.server');
  const ask = (path: string, who: string | null, body?: object) => {
    const url = new URL(`https://example.invalid/api/v1/${path}`), request = new Request(url, body && { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', origin: url.origin } });
    return handler({ request, url, params: { path: url.pathname.slice('/api/v1/'.length) }, locals: { user: who && person(who) } } as Parameters<typeof handler>[0]);
  };
  const id = await pair([film]), good = await ask(`clubs/${id}`, ben);
  expect(good.status).toBe(200);
  expect(good.headers.get('cache-control')).toContain('no-store');
  expect((await ask(`clubs/${id}`, out)).status).toBe(404);
  expect((await ask('clubs', null)).status).toBe(401);
  expect((await ask(`clubs/${id}/elsewhere`, ben)).status).toBe(404);
  expect((await ask('clubs/nothing', ben)).status).toBe(400);
  expect((await ask(`clubs/${id}`, ben, { action: 'vote' })).status).toBe(400);
});
