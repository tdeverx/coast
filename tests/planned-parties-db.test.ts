// A planned party from both sides, against a real database: asking, answering, choosing a time, another time, and who may do what.
import { beforeAll, expect, test } from 'bun:test';
import { getSql } from '../src/lib/server/db';
import { getConfig } from '../src/lib/server/config';
import { partyChoices, partyCommand, planParty, plannedParties, plannedParty } from '../src/lib/planning/parties.server';
import { remindPlan } from '../src/lib/planning/service.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const hour = 3600000, at = (hours: number) => new Date(Math.ceil(Date.now() / hour) * hour + hours * hour).toISOString();
const on = { featurePermissions: { planning: true, parties: true }, features: { planning: true, parties: true } };
let host = '', ana = '', theo = '', stranger = '', movies: string[] = [];
const user = async (name: string, settings: object = on) => (await getSql()`insert into users(username,settings) values(${`${name}-${crypto.randomUUID().slice(0, 8)}`},${settings}::jsonb) returning id`)[0].id as string;
const befriend = async (one: string, other: string) => { const [a, b] = [one, other].sort(); await getSql()`insert into friendships(user_a,user_b,requested_by,state) values(${a},${b},${one},'accepted')`; };
const told = async (id: string) => (await getSql()<{ title: string; body: string | null; open: boolean }[]>`select title,body,dismissed_at is null as open from notifications where user_id=${id} and kind='planning' order by created_at,id`);
const jobs = async (planId: string) => (await getSql()<{ state: string; at: Date }[]>`select state,next_attempt_at as at from outbox_actions where kind='planning.reminder' and payload->>'planId'=${planId} order by created_at,id`);
const wants = async (id: string, ...titles: string[]) => { for (const one of titles) await getSql()`insert into tracking_state(user_id,media_id,watchlist) values(${id},${one},true)`; };

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql(), config = await getConfig();
  await db`insert into system_settings(key,value) values('coast',${{ ...config, experimentalPlanning: true, experimentalParties: true }}::jsonb) on conflict(key) do update set value=excluded.value`;
  [host, ana, theo, stranger] = await Promise.all(['host', 'ana', 'theo', 'stranger'].map((name) => user(name))) as [string, string, string, string];
  await befriend(host, ana); await befriend(host, theo);
  const [instance] = await db`insert into provider_instances(provider,name,base_url,enabled) values('jellyfin',${`Party ${crypto.randomUUID()}`},'http://party.invalid',true) returning id`;
  const [connection] = await db`insert into provider_connections(user_id,instance_id,external_user_id,status) values(${host},${instance.id},'host','connected') returning id`;
  for (const title of ['Both', 'Ana', 'Theo', 'Away']) {
    const [work] = await db`insert into works(category,kind) values('screen','movie') returning id`;
    await db`insert into media(id,kind,title,runtime_minutes) values(${work.id},'movie',${title},100)`;
    if (title !== 'Away') {
      const [item] = await db`insert into provider_items(instance_id,external_id,media_id,kind) values(${instance.id},${title},${work.id},'movie') returning id`;
      await db`insert into availability(user_id,connection_id,media_id,provider_item_id,verified_at) values(${host},${connection.id},${work.id},${item.id},now())`;
    }
    movies.push(work.id);
  }
  await wants(ana, movies[0]!, movies[1]!, movies[3]!); await wants(theo, movies[0]!, movies[2]!);
});
const choices = (...friends: string[]) => partyChoices(host, new URL(`http://coast/?${friends.map((id) => `friend=${id}`).join('&')}`));

run('the shared list is of exactly those who are picked, what most of them want first', async () => {
  expect((await choices()).titles).toEqual([]);
  expect((await choices()).friends.map(({ id }) => id).sort()).toEqual([ana, theo].sort());
  expect((await choices(ana)).titles.map(({ title }) => title)).toEqual(['Ana', 'Both']);
  expect((await choices(theo)).titles.map(({ title }) => title)).toEqual(['Both', 'Theo']);
  const both = await choices(theo, ana);
  expect(both.titles.map(({ title }) => title)).toEqual(['Both', 'Ana', 'Theo']);
  expect(both.wants[movies[0]!]).toEqual([theo, ana]);
  await expect(choices(stranger)).rejects.toMatchObject({ status: 403 });
});

run('a search looks through everything that can be watched here', async () => {
  const look = (q: string) => partyChoices(host, new URL(`http://coast/?friend=${ana}&q=${encodeURIComponent(q)}`));
  expect((await look('th')).titles.map(({ title }) => title)).toEqual(['Theo', 'Both']);
  expect((await look('th')).wants).toEqual({ [movies[0]!]: [ana], [movies[2]!]: [] });
  expect((await look('%')).titles).toEqual([]);
  expect((await look('Away')).titles).toEqual([]);
});

run('a list someone keeps to themselves stays out of it', async () => {
  await getSql()`update users set settings=${{ ...on, social: { sections: { collection: 'private' } } }}::jsonb where id=${ana}`;
  try { expect((await choices(ana)).titles).toEqual([]); } finally { await getSql()`update users set settings=${on}::jsonb where id=${ana}`; }
});

run('friends hear at once, answer, and ask for another time', async () => {
  const party = await planParty(host, { name: '  Movie night ', titles: [movies[0]!, movies[1]!], friends: [ana, theo], pause: 20, startsAt: at(5) });
  expect(party).toMatchObject({ name: 'Movie night', pause: 20, startsAt: at(5), slots: [] });
  expect(party.titles.map(({ title }) => title)).toEqual(['Both', 'Ana']);
  expect((await told(ana)).at(-1)).toMatchObject({ title: expect.stringContaining('asks you along'), body: expect.stringContaining('UTC'), open: true });
  expect((await plannedParties(ana)).map(({ id }) => id)).toContain(party.id);
  await expect(plannedParty(stranger, party.id)).rejects.toMatchObject({ status: 404 });
  await expect(partyCommand(stranger, party.id, { action: 'answer', answer: 'yes' })).rejects.toMatchObject({ status: 404 });
  await expect(partyCommand(ana, party.id, { action: 'off' })).rejects.toMatchObject({ status: 403 });
  await expect(partyCommand(host, party.id, { action: 'answer', answer: 'yes' })).rejects.toMatchObject({ status: 403 });

  await partyCommand(ana, party.id, { action: 'answer', answer: 'yes' });
  expect((await told(host)).at(-1)!.title).toContain('is coming');
  expect((await told(ana)).every(({ open }) => !open)).toBe(true);
  await partyCommand(theo, party.id, { action: 'wish', at: at(6) });
  // Only the host and whoever asks see that.
  const wish = (list: Awaited<ReturnType<typeof plannedParty>>) => list.asked.find(({ id }) => id === theo)!.wish;
  expect(wish(await plannedParty(host, party.id))).toBe(at(6));
  expect(wish(await plannedParty(ana, party.id))).toBeNull();

  const moved = await partyCommand(host, party.id, { action: 'move', friendId: theo }) as Awaited<ReturnType<typeof plannedParty>>;
  expect(moved.startsAt).toBe(at(6));
  expect(moved.asked.map(({ answer }) => answer)).toEqual(['yes', 'yes']);
  expect((await told(ana)).at(-1)!.title).toContain('moved the party');
  const reminders = await jobs(party.id);
  expect(reminders.map(({ state }) => state)).toEqual(['cancelled', 'pending']);
  expect(new Date(reminders[1]!.at).toISOString()).toBe(new Date(Date.parse(at(6)) - 15 * 60000).toISOString());

  await partyCommand(theo, party.id, { action: 'answer', answer: 'no' });
  expect((await plannedParties(theo)).map(({ id }) => id)).not.toContain(party.id);
  await remindPlan(host, party.id);
  expect((await told(ana)).at(-1)).toMatchObject({ title: expect.stringContaining('is coming up'), body: expect.stringContaining('UTC') });
  await getSql()`update media_plans set starts_at=now()+interval '10 minutes' where id=${party.id}`;
  await remindPlan(host, party.id);
  expect((await told(ana)).at(-1)!.title).toContain('is about to start');
  expect((await told(theo)).some(({ title }) => title.includes('about to start'))).toBe(false);

  await partyCommand(host, party.id, { action: 'off' });
  expect((await told(ana)).at(-1)!.title).toContain('called off');
  expect((await told(theo)).some(({ title }) => title.includes('called off'))).toBe(false);
  expect((await jobs(party.id)).some(({ state }) => state === 'pending')).toBe(false);
  await expect(plannedParty(host, party.id)).rejects.toMatchObject({ status: 404 });
});

run('they choose out of several times, and the one that is settled counts as their yes', async () => {
  const slots = [at(30), at(5), at(29)], party = await planParty(host, { titles: [movies[0]!], friends: [ana, theo], slots });
  expect(party).toMatchObject({ startsAt: null, slots: slots.toSorted() });
  expect(await jobs(party.id)).toHaveLength(0);
  await expect(partyCommand(ana, party.id, { action: 'answer', answer: 'yes' })).rejects.toMatchObject({ status: 400 });
  await expect(partyCommand(ana, party.id, { action: 'answer', answer: 'yes', slots: [at(7)] })).rejects.toMatchObject({ status: 400 });
  await expect(partyCommand(ana, party.id, { action: 'wish', at: at(7) })).rejects.toMatchObject({ status: 409 });
  await partyCommand(ana, party.id, { action: 'answer', answer: 'yes', slots: [at(5), at(30)] });
  await partyCommand(theo, party.id, { action: 'answer', answer: 'yes', slots: [at(29)] });
  await expect(partyCommand(host, party.id, { action: 'settle', at: at(7) })).rejects.toMatchObject({ status: 400 });
  const settled = await partyCommand(host, party.id, { action: 'settle', at: at(30) }) as Awaited<ReturnType<typeof plannedParty>>;
  expect(settled).toMatchObject({ startsAt: at(30), slots: [] });
  expect(Object.fromEntries(settled.asked.map(({ id, answer }) => [id, answer]))).toEqual({ [ana]: 'yes', [theo]: 'asked' });
  expect((await jobs(party.id)).map(({ state }) => state)).toEqual(['pending']);
});

run('another time asks everyone again, another movie does not', async () => {
  const party = await planParty(host, { titles: [movies[0]!], friends: [ana], startsAt: at(5) });
  await partyCommand(ana, party.id, { action: 'answer', answer: 'yes' });
  const change = (plan: object) => partyCommand(host, party.id, { action: 'change', plan }) as Promise<Awaited<ReturnType<typeof plannedParty>>>;
  expect((await change({ titles: [movies[1]!], friends: [ana], startsAt: at(5) })).asked[0]!.answer).toBe('yes');
  expect((await told(ana)).at(-1)!.title).toContain('changed what’s on');
  const later = await change({ titles: [movies[1]!], friends: [ana, theo], startsAt: at(8) });
  expect(later.asked.map(({ answer }) => answer)).toEqual(['asked', 'asked']);
  expect((await told(theo)).at(-1)).toMatchObject({ title: expect.stringContaining('asks you along'), open: true });
  expect((await change({ titles: [movies[1]!], friends: [theo], startsAt: at(8) })).asked.map(({ id }) => id)).toEqual([theo]);
  expect((await told(ana)).at(-1)!.title).toContain('called off');
  expect((await plannedParties(ana)).map(({ id }) => id)).not.toContain(party.id);
});

run('only friends who can be in a party are asked, to something that is in Coast', async () => {
  const party = { titles: [movies[0]!], friends: [ana], startsAt: at(5) };
  await expect(planParty(host, { ...party, friends: [stranger] })).rejects.toMatchObject({ status: 403 });
  await expect(planParty(host, { ...party, titles: [crypto.randomUUID()] })).rejects.toMatchObject({ status: 404 });
  await expect(planParty(host, { ...party, startsAt: new Date(Date.now() - hour).toISOString() })).rejects.toThrow();
  const without = await user('without', { featurePermissions: { planning: true, parties: false } });
  await befriend(host, without);
  await expect(planParty(host, { ...party, friends: [without] })).rejects.toMatchObject({ status: 409 });
  expect((await choices()).friends.map(({ id }) => id)).not.toContain(without);
});

run('whoever comes suggests, others would like that too, and the host puts it on', async () => {
  type Party = Awaited<ReturnType<typeof plannedParty>>;
  const lets = { bring: false, suggest: true, control: true };
  const party = await planParty(host, { titles: [movies[0]!], friends: [ana, theo], startsAt: at(5), note: ' Bring snacks ', look: movies[0]!, lets, remind: 60 });
  expect(party).toMatchObject({ note: 'Bring snacks', look: movies[0]!, lets, remind: 60, ideas: [] });
  expect(new Date((await jobs(party.id))[0]!.at).toISOString()).toBe(new Date(Date.parse(at(5)) - hour).toISOString());
  const like = (who: string, titleId: string, on = true) => partyCommand(who, party.id, { action: 'like', titleId, on }) as Promise<Party>;
  await like(ana, movies[1]!); await like(ana, movies[2]!); await like(theo, movies[2]!);
  expect((await plannedParty(host, party.id)).ideas.map(({ title, likes }) => [title.title, likes])).toEqual([['Theo', [ana, theo]], ['Ana', [ana]]]);
  // One note for each that is new, none for who else would like it.
  expect((await told(host)).filter(({ title }) => title.includes('suggests something')).slice(-2).map(({ body }) => body)).toEqual(['Ana', 'Theo']);
  await expect(like(ana, crypto.randomUUID())).rejects.toMatchObject({ status: 404 });
  await expect(partyCommand(ana, party.id, { action: 'take', titleId: movies[2] })).rejects.toMatchObject({ status: 403 });
  await expect(partyCommand(host, party.id, { action: 'take', titleId: movies[0] })).resolves.toMatchObject({ ideas: { length: 2 } });
  const taken = await partyCommand(host, party.id, { action: 'take', titleId: movies[2] }) as Party;
  expect(taken.titles.map(({ title }) => title)).toEqual(['Both', 'Theo']);
  expect(taken.ideas.map(({ title }) => title.title)).toEqual(['Ana']);
  expect((await told(theo)).at(-1)!.title).toContain('changed what’s on');
  expect((await like(ana, movies[1]!, false)).ideas).toEqual([]);
  // What someone would like goes with them.
  await like(theo, movies[1]!); await partyCommand(theo, party.id, { action: 'answer', answer: 'no' });
  expect((await plannedParty(host, party.id)).ideas).toEqual([]);
  const quiet = await planParty(host, { titles: [movies[0]!], friends: [ana], startsAt: at(5), lets: { ...lets, suggest: false } });
  await expect(partyCommand(ana, quiet.id, { action: 'like', titleId: movies[1], on: true })).rejects.toMatchObject({ status: 403 });
});

run('how it keeps together is kept, and a plan without it gets what a party has by itself', async () => {
  const lets = { bring: false, suggest: true, control: false }, plan = { titles: [movies[0]!], friends: [ana], startsAt: at(5) };
  expect((await planParty(host, { ...plan, lets })).lets).toEqual({ ...lets, ready: false, waits: true, drops: 'transfer' });
  const own = { ...lets, ready: true, waits: false, drops: 'wait' as const };
  expect((await planParty(host, { ...plan, lets: own })).lets).toEqual(own);
  await expect(planParty(host, { ...plan, lets: { ...lets, drops: 'never' } })).rejects.toThrow();
});

run('someone who comes brings a friend of the host, only where that is allowed', async () => {
  const lets = { bring: true, suggest: false, control: false }, party = await planParty(host, { titles: [movies[0]!], friends: [ana], startsAt: at(5), lets });
  const bring = (friendId: string, id = party.id) => partyCommand(ana, id, { action: 'bring', friendId });
  await expect(bring(theo)).rejects.toMatchObject({ status: 403 });
  await befriend(ana, theo); await befriend(ana, stranger);
  const around = (await partyChoices(ana, new URL(`http://coast/?party=${party.id}`))).friends.map(({ id }) => id);
  expect(around).toContain(theo); expect(around).not.toContain(stranger);
  await expect(bring(stranger)).rejects.toMatchObject({ status: 403 });
  expect((await bring(theo) as Awaited<ReturnType<typeof plannedParty>>).asked.map(({ id }) => id)).toEqual([ana, theo]);
  expect((await told(theo)).at(-1)).toMatchObject({ title: expect.stringContaining('asks you along'), open: true });
  expect((await told(host)).at(-1)!.title).toMatch(/brings theo/);
  const closed = await planParty(host, { titles: [movies[0]!], friends: [ana], startsAt: at(5) });
  await expect(bring(theo, closed.id)).rejects.toMatchObject({ status: 403 });
});

run('shows, music, books and comics can be on too, as far as they are here', async () => {
  const db = getSql(), config = await getConfig();
  await db`update system_settings set value=${{ ...config, experimentalPlanning: true, experimentalParties: true, experimentalMusic: true, experimentalBooks: true, experimentalComics: true }}::jsonb where key='coast'`;
  const [connection] = await db`select id,instance_id from provider_connections where user_id=${host}`, made: Record<string, string> = {};
  const add = async (category: string, kind: string, title: string, here = true) => {
    const [{ id }] = await db`insert into works(category,kind) values(${category},${kind}) returning id`; made[title] = id;
    if (category === 'screen') await db`insert into media(id,kind,title) values(${id},${kind},${title})`;
    else if (category === 'music') await db`insert into music_works(id,kind,title) values(${id},${kind},${title})`;
    else await db`insert into reading_works(id,provider,external_id,source_url,kind,title) values(${id},'openlibrary',${title},'https://books.test',${kind},${title})`;
    if (!here) return id;
    const [item] = await db`insert into provider_items(instance_id,external_id,media_id,kind) values(${connection.instance_id},${title},${id},${kind}) returning id`;
    await db`insert into availability(user_id,connection_id,media_id,provider_item_id,verified_at) values(${host},${connection.id},${id},${item.id},now())`;
    return id;
  };
  const show = await add('screen', 'show', 'Quartz show', false), episode = await add('screen', 'episode', 'Quartz pilot');
  await db`insert into shows(media_id) values(${show})`;
  await db`insert into episodes(media_id,show_id,season_number,episode_number) values(${episode},${show},1,1)`;
  for (const [category, kind] of [['music', 'album'], ['music', 'track'], ['book', 'book'], ['comic', 'comic']] as const) await add(category, kind, `Quartz ${kind}`);
  await add('book', 'book', 'Quartz away', false);
  const found = await partyChoices(host, new URL(`http://coast/?friend=${ana}&q=quartz`));
  expect(found.titles.map(({ title }) => title)).toEqual(['Quartz album', 'Quartz book', 'Quartz comic', 'Quartz show', 'Quartz track']);
  expect(found.titles.map(({ id }) => id)).toEqual(['album', 'book', 'comic', 'show', 'track'].map((kind) => made[`Quartz ${kind}`]!));
  await wants(ana, show); await db`insert into reading_progress(user_id,work_id,state) values(${ana},${made['Quartz book']!},'planned')`;
  expect((await choices(ana)).titles.map(({ title }) => title)).toEqual(expect.arrayContaining(['Quartz show', 'Quartz book']));
  const party = await planParty(host, { titles: [made['Quartz album']!, show, made['Quartz book']!], friends: [ana], startsAt: at(5) });
  expect(party.titles.map(({ id }) => id)).toEqual([made['Quartz album']!, show, made['Quartz book']!]);
  await partyCommand(host, party.id, { action: 'off' });
  await db`delete from tracking_state where media_id=${show}`; await db`delete from reading_progress where user_id=${ana}`;
});
