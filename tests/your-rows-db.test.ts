import { afterAll, beforeAll, expect, test } from 'bun:test';
import { and, eq } from 'drizzle-orm';
import { closeDb, getDb, getSql } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { getConfig } from '../src/lib/server/config';
import { yourRows } from '../src/lib/recommendations/your-rows.server';
import type { Before, BeforeAnswer, ItemsAnswer, LovedAnswer, MakersAnswer, NightsAnswer, RowPlan, TonightAnswer, WorldsAnswer, ComingAnswer, ComingUpAnswer } from '../src/lib/recommendations/your-rows';
import { pruneTransientRecords } from '../src/lib/server/storage/retention.server';

const on = process.env.COAST_DB_TEST === '1', run = on ? test : test.skip;
const me = crypto.randomUUID(), friend = crypto.randomUUID(), invited = crypto.randomUUID(), instance = crypto.randomUUID(), connection = crypto.randomUUID();
const ask = <Answer>(row: string, query: Record<string, string> = {}, user = me) => yourRows(user, row, new URL(`http://coast/?${new URLSearchParams(query)}`), new AbortController().signal) as Promise<Answer>;
const day = (away: number) => new Date(Date.now() + away * 86400000).toISOString().slice(0, 10);
async function add(kind: 'movie' | 'show' | 'episode' | 'season', title: string, more: Partial<typeof s.media.$inferInsert> = {}, here = true) {
  const id = crypto.randomUUID(), db = getDb();
  await db.insert(s.media).values({ id, kind, title, ...more });
  if (!here) return id;
  const [item] = await db.insert(s.providerItems).values({ instanceId: instance, mediaId: id, externalId: id, kind }).returning({ id: s.providerItems.id });
  await db.insert(s.availability).values({ userId: me, connectionId: connection, providerItemId: item!.id, mediaId: id });
  return id;
}
const facts = (mediaId: string, raw: Record<string, unknown>, provider = 'tmdb') => getSql()`insert into metadata_snapshots(media_id,provider,raw) values(${mediaId},${provider},${JSON.stringify(raw)}::text::jsonb)`;

beforeAll(async () => {
  if (!on) return;
  const db = getDb(), value = { ...await getConfig(), experimentalParties: true, experimentalPlanning: true };
  await db.insert(s.systemSettings).values({ key: 'coast', value }).onConflictDoUpdate({ target: s.systemSettings.key, set: { value } });
  await db.insert(s.users).values([me, friend, invited].map((id, i) => ({ id, username: `rows-${i}-${id}` })));
  await db.insert(s.providerInstances).values({ id: instance, provider: 'jellyfin', name: 'Home', baseUrl: 'http://home', credentials: 'x' });
  await db.insert(s.providerConnections).values({ id: connection, userId: me, instanceId: instance, externalUserId: 'x', status: 'connected' });
});
afterAll(async () => { if (on) await closeDb(); });

run('an empty account gets an answer to every row, and no row is planned', async () => {
  const nobody = crypto.randomUUID();
  await getDb().insert(s.users).values({ id: nobody, username: `rows-${nobody}` });
  const plan = await ask<RowPlan>('plan', {}, nobody);
  expect(plan).toMatchObject({ seeds: [], genres: [], stars: [], years: false, albums: false, collections: false, releases: false, before: 0, networks: [], studios: [], nights: false, loved: false, worlds: false });
  expect(await ask<BeforeAnswer>('before', {}, nobody)).toEqual({ all: [] });
  expect(await ask<ComingAnswer>('coming', { from: '2026-03-02T05:00:00.000Z', to: '2026-03-09T05:00:00.000Z' }, nobody)).toEqual({ coming: [], next: null });
  expect(await ask<MakersAnswer>('networks', {}, nobody)).toEqual({ makers: [] });
  expect(await ask<MakersAnswer>('studios', {}, nobody)).toEqual({ makers: [] });
  expect(await ask<NightsAnswer>('nights', {}, nobody)).toEqual({ nights: [] });
  expect(await ask<ItemsAnswer>('in-time', { minutes: '120' }, nobody)).toEqual({ items: [] });
});
run('networks count only shows someone can play, by the name TMDB gives before any other', async () => {
  for (let i = 0; i < 4; i++) {
    const id = await add('show', `Oak ${i}`, {}, i < 3);
    await getDb().insert(s.shows).values({ mediaId: id, network: 'Another name' });
    await facts(id, { facts: { networks: [{ name: 'Oak' }, { name: 'Second' }] } });
  }
  expect((await ask<MakersAnswer>('networks')).makers.map(({ name, many, covers }) => [name, many, covers.length])).toEqual([['Oak', 3, 3]]);
  expect((await ask<ItemsAnswer>('network', { name: 'Oak' })).items).toHaveLength(3);
  expect((await ask<ItemsAnswer>('network', { name: 'Another name' })).items).toHaveLength(0);
});
run('studios count only movies someone can play, by the first one that is named', async () => {
  for (let i = 0; i < 4; i++) await facts(await add('movie', `Lantern ${i}`, {}, i < 3), { facts: { studios: [{ name: 'Lantern' }, { name: 'Second' }] } });
  await facts(await add('show', 'A show of theirs'), { facts: { studios: [{ name: 'Lantern' }] } });
  expect((await ask<MakersAnswer>('studios')).makers.map(({ name, many, covers }) => [name, many, covers.length])).toEqual([['Lantern', 3, 3]]);
  expect((await ask<ItemsAnswer>('studio', { name: 'Lantern' })).items.map(({ kind }) => kind)).toEqual(['movie', 'movie', 'movie']);
  expect((await ask<ItemsAnswer>('studio', { name: 'Second' })).items).toHaveLength(0);
});
run('over in time leaves out what is too long, seen or not here', async () => {
  const fits = await add('movie', 'Fits', { runtimeMinutes: 95 }), seen = await add('movie', 'Seen', { runtimeMinutes: 90 });
  await add('movie', 'Too long', { runtimeMinutes: 121 }); await add('movie', 'Not here', { runtimeMinutes: 90 }, false);
  await getDb().insert(s.trackingState).values({ userId: me, mediaId: seen, watched: true });
  expect((await ask<ItemsAnswer>('in-time', { minutes: '120' })).items.map(({ id }) => id)).toEqual([fits]);
  expect(ask('in-time', { minutes: '5000' })).rejects.toThrow();
});
run('on tonight has what starts between the two moments, on the network of its show', async () => {
  const show = await add('show', 'Tonight', {}, false), season = await add('season', 'Season 1', {}, false), db = getDb();
  await db.insert(s.shows).values({ mediaId: show, network: 'Lantern' });
  await db.insert(s.seasons).values({ mediaId: season, showId: show, seasonNumber: 1 });
  for (const [n, at] of ['2026-03-02T19:59:00.000Z', '2026-03-02T20:00:00.000Z', '2026-03-02T23:00:00.000Z'].entries()) {
    const id = await add('episode', `Part ${n}`, {}, false);
    await db.insert(s.episodes).values({ mediaId: id, showId: show, seasonId: season, seasonNumber: 1, episodeNumber: n + 1 });
    await facts(id, { firstAiredAt: at }, 'trakt');
  }
  const { airing } = await ask<TonightAnswer>('tonight', { from: '2026-03-02T20:00:00.000Z', to: '2026-03-02T23:00:00.000Z' });
  expect(airing.map(({ network, at, item }) => [network, at, item.title])).toEqual([['Lantern', '2026-03-02T20:00:00.000Z', 'Part 1']]);
  const mine = async () => (await ask<TonightAnswer>('tonight', { from: '2026-03-02T20:00:00.000Z', to: '2026-03-02T23:00:00.000Z', mine: '' })).airing.map(({ item }) => item.title), of = and(eq(s.trackingState.userId, me), eq(s.trackingState.mediaId, show));
  await db.insert(s.trackingState).values({ userId: friend, mediaId: show, watchlist: true });
  expect(await mine()).toEqual([]);
  await db.insert(s.trackingState).values({ userId: me, mediaId: show, watchlist: true });
  expect(await mine()).toEqual(['Part 1']);
  await db.update(s.trackingState).set({ dropped: true }).where(of);
  expect(await mine()).toEqual([]);
});
run('before the next one has the ones that came before it, in order, once there are enough', async () => {
  const next = await add('movie', 'Third Tide', { releaseDate: day(12) }, false), other = await add('movie', 'Lonely', { releaseDate: day(3) }, false), db = getDb();
  await db.insert(s.trackingState).values([next, other].map((mediaId) => ({ userId: me, mediaId, watchlist: true })));
  await facts(next, { collection: { id: '7', name: 'Tide' } }); await facts(other, { collection: { id: '8', name: 'Alone' } });
  const old = [await add('movie', 'B', { releaseDate: '2001-01-01' }), await add('movie', 'A', { releaseDate: '1999-01-01' })];
  for (const id of old) await facts(id, { collection: { id: '7', name: 'Tide' } });
  expect((await ask<BeforeAnswer>('before')).all).toEqual([]);
  const last = await add('movie', 'C', { releaseDate: '2010-01-01' });
  await facts(last, { collection: { id: '7', name: 'Tide' } });
  await db.insert(s.trackingState).values([{ userId: me, mediaId: old[0]!, watched: true }, { userId: me, mediaId: last, watched: true, lastWatchedAt: new Date('2026-02-03T20:00:00Z') }]);
  await getSql()`update media set runtime_minutes=100 where id in ${getSql()([...old, last])}`;
  const [answer] = (await ask<BeforeAnswer>('before')).all as [Before];
  expect([answer.on, answer.minutes]).toEqual([day(12), 100]);
  expect([answer.next.id, answer.items.map(({ title }) => title)]).toEqual([next, ['A', 'B', 'C']]);
  expect(answer.watched).toEqual({ [old[0]!]: null, [last]: '2026-02-03T20:00:00.000Z' });
  expect((await ask<RowPlan>('plan')).before).toBe(1);
});
async function series(title: string, parts: [season: number, episode: number, date: string | null, at?: string, here?: boolean][]) {
  const show = await add('show', title, {}, false), seasons = new Map<number, string>(), db = getDb(), ids: string[] = [];
  await db.insert(s.shows).values({ mediaId: show });
  for (const [seasonNumber, episodeNumber, releaseDate, at, here = false] of parts) {
    if (!seasons.has(seasonNumber)) { const id = await add('season', `Season ${seasonNumber}`, {}, false); seasons.set(seasonNumber, id); await db.insert(s.seasons).values({ mediaId: id, showId: show, seasonNumber }); }
    const id = await add('episode', `${title} ${seasonNumber}.${episodeNumber}`, { releaseDate, runtimeMinutes: 50 }, here);
    await db.insert(s.episodes).values({ mediaId: id, showId: show, seasonId: seasons.get(seasonNumber)!, seasonNumber, episodeNumber });
    if (at) await facts(id, { firstAiredAt: at }, 'trakt');
    ids.push(id);
  }
  return { show, ids };
}
run('before a show is back there are the episodes of it you have not seen, for a show you follow', async () => {
  const parts = [1, 2, 3, 4].map((n) => [1, n, '2020-01-01', undefined, true] as [number, number, string, undefined, boolean]);
  const back = await series('Harbour', [...parts, [1, 5, '2020-01-01'], [2, 1, day(5)], [2, 2, day(12)]]), db = getDb();
  const of = async () => (await ask<BeforeAnswer>('before')).all.find(({ next }) => next.id === back.show);
  expect(await of()).toBeUndefined();
  await db.insert(s.trackingState).values({ userId: me, mediaId: back.ids[0]!, watched: true });
  const answer = (await of())!;
  expect([answer.on, answer.minutes, answer.items.map(({ episodeNumber }) => episodeNumber)]).toEqual([day(5), 150, [2, 3, 4]]);
  await db.insert(s.trackingState).values({ userId: me, mediaId: back.show, dropped: true });
  expect(await of()).toBeUndefined();
});
run('what comes is what you follow, by its hour or else its day, and nothing you dropped', async () => {
  const one = await series('Weekly', [[1, 1, '2026-03-01', '2026-03-02T04:59:00.000Z'], [1, 2, '2026-03-03', '2026-03-04T02:00:00.000Z'], [1, 3, '2026-03-05'], [1, 4, '2026-03-20'], [1, 5, null, '2026-03-06T20:00:00.000Z']]), other = await series('Not mine', [[1, 1, '2026-03-04']]), gone = await series('Dropped', [[1, 1, '2026-03-04']]);
  await getDb().insert(s.trackingState).values([{ userId: me, mediaId: one.show, watchlist: true }, { userId: me, mediaId: gone.show, watchlist: true, dropped: true }]);
  const [film, unknown, known] = [await add('movie', 'Out then', { releaseDate: '2026-03-07' }, false), await add('show', 'No episodes yet', { releaseDate: '2026-03-08' }, false), one.show];
  await add('movie', 'Nobody waits for it', { releaseDate: '2026-03-07' }, false); await getSql()`update media set release_date='2026-03-06' where id=${known}`;
  await getDb().insert(s.trackingState).values([film, unknown].map((mediaId) => ({ userId: me, mediaId, watchlist: true })));
  const { coming, next } = await ask<ComingAnswer>('coming', { from: '2026-03-02T05:00:00.000Z', to: '2026-03-09T05:00:00.000Z' });
  expect(next?.slice(0, 10)).toBe('2026-03-20');
  expect((await ask<ComingAnswer>('coming', { from: '2026-03-10T05:00:00.000Z', to: '2026-03-17T05:00:00.000Z' })).coming).toEqual([]);
  expect(coming.map(({ at, on, item }) => [at ?? on, item.id])).toEqual([['2026-03-04T02:00:00.000Z', one.ids[1]!], ['2026-03-05', one.ids[2]!], ['2026-03-06T20:00:00.000Z', one.ids[4]!], ['2026-03-07', film], ['2026-03-08', unknown]]);
  expect(coming.some(({ item }) => other.ids.includes(item.id))).toBe(false);
  expect(ask('coming', { from: '2026-03-02T05:00:00.000Z', to: '2026-04-09T05:00:00.000Z' })).rejects.toThrow();
});
run('coming up has everything with a day, whoever follows it, and each show once', async () => {
  const from = '2031-05-01', of = async (kind: string, start = from) => (await ask<ComingUpAnswer>('coming-up', { kind, from: start })).coming.map(({ item, on, many }) => [item.title, on, many]);
  await add('movie', 'Today', { releaseDate: from }, false); await add('movie', 'Later', { releaseDate: '2031-07-30' }, false);
  await add('movie', 'Out', { releaseDate: '2031-04-30' }, false); await add('movie', 'Too far', { releaseDate: '2031-07-31' }, false); await add('movie', 'Away', { releaseDate: from, catalogueExcluded: true }, false);
  expect(await of('movie')).toEqual([['Today', from, 1], ['Later', '2031-07-30', 1]]);
  await add('show', 'Brand new', { releaseDate: '2031-05-04' }, false);
  await series('Weekly', [[2, 1, '2031-04-24'], [2, 2, '2031-05-03'], [2, 3, '2031-05-10']]); await series('At once', [[1, 2, '2031-05-02'], [1, 1, '2031-05-02']]);
  const coming = (await ask<ComingUpAnswer>('coming-up', { kind: 'show', from })).coming;
  expect(coming.map(({ item, on, many }) => [item.kind === 'episode' ? `${item.showTitle} ${item.episodeNumber}` : item.title, on, many])).toEqual([['At once 1', '2031-05-02', 2], ['Weekly 2', '2031-05-03', 1], ['Brand new', '2031-05-04', 1]]);
  // Two parts of a show that TMDB splits up stand there as the one show they are shown as.
  const root = await series('Split', [[1, 1, '2031-05-06']]), part = await series('Split part', [[1, 1, '2031-05-06'], [1, 2, '2031-05-07']]);
  await getDb().insert(s.showLinks).values({ rootId: root.show, seasonNumber: 2, partId: part.show, partSeason: 1, state: 'linked', shown: 'together', madeBy: 'admin', reason: 'admin' });
  const split = (await ask<ComingUpAnswer>('coming-up', { kind: 'show', from: '2031-05-06' })).coming.filter(({ item }) => item.showTitle?.startsWith('Split'));
  expect(split.map(({ item, on, many }) => [item.id, item.showTitle, on, many])).toEqual([[root.ids[0]!, 'Split', '2031-05-06', 2]]);
  // Before its episodes have a day, it is the day of the part itself, on the card of the whole show.
  const whole = await series('Whole', [[1, 1, '2020-01-01']]), next = (await series('Whole part', [[1, 1, '2020-02-01']])).show;
  await getSql()`update media set release_date='2031-05-08' where id=${next}`;
  await getDb().insert(s.showLinks).values({ rootId: whole.show, seasonNumber: 2, partId: next, partSeason: 1, state: 'linked', shown: 'together', madeBy: 'admin', reason: 'admin' });
  expect((await ask<ComingUpAnswer>('coming-up', { kind: 'show', from: '2031-05-08' })).coming.map(({ item, on }) => [item.id, on])).toContainEqual([whole.show, '2031-05-08']);
  expect(ask('coming-up', { kind: 'album', from })).rejects.toThrow(); expect(ask('coming-up', { kind: 'movie' })).rejects.toThrow();
});
run('a season TMDB keeps as a show of its own comes to whoever began the show it belongs to, until they drop that', async () => {
  const root = await series('Told every year', [[1, 1, '2020-01-01']]), part = await series('Told once more', [[1, 1, '2027-06-03']]), sql = getSql();
  const from = '2027-06-01T05:00:00.000Z', to = '2027-06-08T05:00:00.000Z', comes = async () => (await ask<ComingAnswer>('coming', { from, to })).coming.map(({ item }) => item.id);
  await getDb().insert(s.trackingState).values({ userId: me, mediaId: root.ids[0]!, watched: true });
  expect(await comes()).toEqual([]);
  await getDb().insert(s.showLinks).values({ rootId: root.show, seasonNumber: 2, partId: part.show, partSeason: 1, state: 'linked', madeBy: 'admin', reason: 'admin' });
  expect(await comes()).toEqual([part.ids[0]!]);
  await sql`update show_links set shown='own' where part_id=${part.show}`;
  expect(await comes()).toEqual([]);
  await sql`update show_links set shown='all' where part_id=${part.show}`;
  await sql`insert into tracking_state(user_id,media_id,dropped) values(${me},${root.show},true) on conflict(user_id,media_id) do update set dropped=true`;
  expect(await comes()).toEqual([]);
});
run('a party stays a night with friends once its room is gone, without whoever was only invited', async () => {
  const film = await add('movie', 'Together', {}, false), sql = getSql(), room = crypto.randomUUID();
  await sql`insert into synced_rooms(id,host_id,media_id,media_type,duration_seconds,created_at,ended_at) values(${room},${me},${film},'video',6000,now()-interval '9 days',now()-interval '8 days')`;
  for (const id of [me, friend]) await sql`insert into synced_participants(room_id,user_id,heartbeat_at) values(${room},${id},now()-interval '8 days')`;
  await sql`insert into synced_participants(room_id,user_id) values(${room},${invited})`;
  const before = await ask<NightsAnswer>('nights');
  expect(before.nights.map(({ id, item, with: people }) => [id, item.id, people.length])).toEqual([[room, film, 1]]);
  await pruneTransientRecords();
  expect(await sql`select id from synced_rooms where id=${room}`).toHaveLength(0);
  expect(await ask<NightsAnswer>('nights')).toEqual(before);
  expect((await ask<NightsAnswer>('nights', {}, friend)).nights).toHaveLength(1);
  expect((await ask<NightsAnswer>('nights', {}, invited)).nights).toHaveLength(0);
});
run('friends love these uses visible ratings, never pins or titles you have seen', async () => {
  const db = getDb(), [userA, userB] = [me, friend].sort(), film = await add('movie', 'Loved', {}, false), hearted = await add('movie', 'Hearted', {}, false), fine = await add('movie', 'Only fine', {}, false), seen = await add('movie', 'Loved and seen', {}, false);
  const [otherA, otherB] = [me, invited].sort();
  const rate = (userId: string, mediaId: string, value: number) => db.insert(s.ratings).values({ userId, mediaId, value } as typeof s.ratings.$inferInsert);
  await rate(friend, film, 4.5); await rate(friend, fine, 3); await rate(friend, seen, 5); await rate(invited, film, 5);
  await db.insert(s.trackingState).values([{ userId: friend, mediaId: hearted, favourite: true }, { userId: me, mediaId: seen, watched: true }]);
  const loved = async () => (await ask<LovedAnswer>('loved')).loved.map(({ item, by }) => [item.id, by.length]);
  expect(await loved()).toEqual([]);
  await db.insert(s.friendships).values([{ userA: userA!, userB: userB!, requestedBy: me, state: 'accepted' }, { userA: otherA!, userB: otherB!, requestedBy: me, state: 'accepted' }]);
  expect(await loved()).toEqual([[film, 2]]);
  await getSql()`update users set settings=jsonb_set(coalesce(settings,'{}'::jsonb),'{social}','{"sections":{"ratings":"private"}}'::jsonb) where id=${friend}`;
  expect(await loved()).toEqual([[film, 1]]);
});
run('worlds have what someone can play of them, each show once, and are only planned once there are enough', async () => {
  const sql = getSql(), db = getDb(), setting = async (worlds: boolean) => { const value = { ...await getConfig(), worlds }; await db.insert(s.systemSettings).values({ key: 'coast', value }).onConflictDoUpdate({ target: s.systemSettings.key, set: { value } }); };
  for (const [u, name] of ['Tide', 'Ember', 'North'].entries()) {
    const id = name.toLowerCase();
    await sql`insert into universes(id,name,position) values(${id},${name},${u})`;
    for (const i of [0, 1, 2, 3]) {
      const film = await add('movie', `${name} ${i}`, { backdropPath: `/${id}-${i}.webp` }, i < 4 - u), tmdb = String(7000 + u * 10 + i);
      await db.insert(s.externalIds).values({ mediaId: film, provider: 'tmdb', externalId: tmdb, mediaKind: 'movie' });
      await sql`insert into universe_titles(id,media_kind,tmdb_id,listing) values(${`${id}-${i}`},'movie',${tmdb},'{}'::jsonb)`;
      await sql`insert into universe_entries(universe_id,key,title_id,name,kind,position,weight,strand) values(${id},${`${id}-${i}`},${`${id}-${i}`},${`${name} ${i}`},'movie',${i},'essential','main')`;
    }
  }
  await setting(false);
  expect(await ask<WorldsAnswer>('worlds')).toEqual({ worlds: [] }); expect((await ask<RowPlan>('plan')).worlds).toBe(false);
  await setting(true);
  const { worlds } = await ask<WorldsAnswer>('worlds');
  expect(worlds.map(({ id, have, covers }) => [id, have, covers.length])).toEqual([['tide', 4, 4], ['ember', 3, 3], ['north', 2, 2]]);
  expect((await ask<RowPlan>('plan')).worlds).toBe(true);
  expect((await ask<ItemsAnswer>('world', { id: 'ember' })).items.map(({ title }) => title)).toEqual(['Ember 0', 'Ember 1', 'Ember 2']);
  expect(await ask<WorldsAnswer>('worlds', {}, friend)).toEqual({ worlds: [] });
});
run('the plan has every medium that is switched on, with what you like of each', async () => {
  const db = getDb(), someone = crypto.randomUUID(), game = crypto.randomUUID();
  await db.insert(s.users).values({ id: someone, username: `rows-${someone}` });
  const media = async () => (await ask<RowPlan>('plan', {}, someone)).media.map(({ medium, much, seeds }) => [medium, much, seeds.map(({ item, liked }) => [item.title, liked])]);
  expect(await media()).toEqual([['screen', 0, []]]);
  const value = { ...await getConfig(), experimentalGaming: true };
  await db.insert(s.systemSettings).values({ key: 'coast', value }).onConflictDoUpdate({ target: s.systemSettings.key, set: { value } });
  await db.insert(s.games).values({ id: game, title: 'Slow Harbour', genres: ['Puzzle'], posterPath: '/slow.webp' });
  await db.insert(s.ratings).values({ userId: someone, mediaId: game, value: 5 });
  expect(await media()).toEqual([['game', 1, [['Slow Harbour', true]]], ['screen', 0, []]]);
});
