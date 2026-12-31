import { beforeAll, expect, test } from 'bun:test';
import { updateProfile } from '../src/lib/core/profile/service.server';
import { askProfile } from '../src/lib/profile/ask.server';
import { profileLately } from '../src/lib/profile/lately.server';
import { profileRows } from '../src/lib/profile/rows.server';
import { profileTop } from '../src/lib/profile/top.server';
import { getSql } from '../src/lib/server/db';
import { profileData, profileBackground } from '../src/lib/server/queries/profile';
import { notificationInbox } from '../src/lib/server/notifications/inbox';
import { friends } from '../src/lib/social/service.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const owner = crypto.randomUUID(), friend = crypto.randomUUID(), home = crypto.randomUUID();
const first = crypto.randomUUID(), second = crypto.randomUUID(), other = crypto.randomUUID();
const read = (viewer: string) => profileTop(viewer, 'fixture-owner');
const top = { action: 'top', as: 'glow', since: false, friends: true, now: false, mediaId: first };

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql();
  await db`insert into users(id, username, password_hash, settings) values
    (${owner}, 'fixture-owner', 'fixture', '{"profile":{"displayName":"Fixture","bio":"Before"},"social":{"audience":"friends"}}'),
    (${friend}, 'fixture-friend', 'fixture', '{}'), (${home}, 'fixture-home', 'fixture', '{}')`;
  await db`insert into home_profiles(owner_id, member_id) values (${home}, ${owner})`;
  await db`insert into friendships(user_a, user_b, requested_by, state)
    values (least(${owner}::uuid, ${friend}::uuid), greatest(${owner}::uuid, ${friend}::uuid), ${owner}, 'accepted')`;
  await db`insert into media(id, kind, title) values
    (${first}, 'movie', 'First picture'), (${second}, 'movie', 'Second picture'), (${other}, 'movie', 'Outside')`;
  await db`insert into movies(media_id) values (${first}), (${second}), (${other})`;
  await db`insert into tracking_state(user_id, media_id, favourite) values
    (${owner}, ${first}, true), (${owner}, ${second}, true), (${friend}, ${other}, true)`;
});

run('the owner chooses one fixed top from enabled favourites without changing other profile settings', async () => {
  const db = getSql();
  await expect(updateProfile(friend, { ...top, userId: owner })).rejects.toThrow();
  await expect(updateProfile(home, top)).rejects.toThrow('favourites');
  await expect(updateProfile(owner, { ...top, mediaId: other })).rejects.toThrow('favourites');
  await expect(updateProfile(owner, { ...top, bio: 'a'.repeat(121) })).rejects.toThrow();
  await expect(updateProfile(owner, { ...top, as: 'activity' })).rejects.toThrow();
  await updateProfile(owner, { ...top, bio: ' After ' });
  await db`update tracking_state set updated_at = now() where media_id = ${second}`;
  await updateProfile(owner, { action: 'pin', mediaId: second, value: true });
  const own = await read(owner);
  expect(own).toMatchObject({ name: 'Fixture', story: 'After', as: 'glow', picture: { id: first },
    mine: true, friends: 1, edit: { since: false, friends: true, now: false, as: 'glow' } });
  if (own.closed) throw new Error('Missing owner access');
  expect(own.favourites.map(item => item.id)).toEqual([second, first]);
  const shared = await read(friend);
  expect(shared).toMatchObject({ name: 'Fixture', picture: { id: first }, mine: false, friend: true, now: false });
  expect(JSON.stringify(shared)).not.toMatch(/"edit"|"since"|"friends"|"pinnedFavourites"|"settings"/);
  await expect(read(home)).rejects.toThrow('Profile not found');
  await updateProfile(owner, { ...top, as: 'wall', since: true, friends: false });
  expect(await read(owner)).toMatchObject({ as: 'wall', friends: undefined, story: 'After', since: expect.any(String) });
  await updateProfile(owner, { ...top, as: 'picture' });
  expect(await read(friend)).toMatchObject({ as: 'picture', picture: { id: first } });
});

run('a comparison needs accepted friendship, shared insights and the matching section for each category', async () => {
  const db = getSql();
  const rows = () => profileRows(friend, 'fixture-owner');
  await db`update media set release_date = current_date + 7 where id = ${second}`;
  await db`update tracking_state set watchlist = true where user_id = ${owner} and media_id = ${second}`;
  await db`insert into tracking_state(user_id, media_id, favourite) values (${friend}, ${first}, true)`;
  await db`insert into ratings(user_id, media_id, value) values
    (${owner}, ${other}, 2), (${friend}, ${other}, 5), (${friend}, ${first}, 3), (${owner}, ${first}, 4)`;
  const shared = await rows();
  expect(shared).toMatchObject({
    upcoming: [{ item: { id: second } }], both: [{ id: first }], apart: [{ id: other }], fresh: [{ id: second }],
  });
  // Their stars put a title in front, and one they gave few to is left out.
  expect(shared.best.map(item => item.id)).toEqual([first]);
  await expect(profileRows(home, 'fixture-owner')).rejects.toThrow('private');
  await db`insert into tracking_state(user_id, media_id, play_count) values (${friend}, ${second}, 1)`;
  expect((await rows()).fresh).toEqual([]);
  await db`update users set settings = jsonb_set(settings, '{social}', '{
    "sections":{"favourites":"private","collection":"private","ratings":"private"}
  }') where id = ${owner}`;
  expect(await rows()).toEqual({ upcoming: [], best: [], both: [], apart: [], fresh: [] });
  await db`update users set settings = jsonb_set(settings, '{social}', '{"categories":{"screen":"private"}}') where id = ${owner}`;
  expect(await rows()).toEqual({ upcoming: [], best: [], both: [], apart: [], fresh: [] });
  await db`update users set settings = jsonb_set(settings, '{social}', '{"sections":{"insights":"private"}}') where id = ${owner}`;
  expect(await rows()).toMatchObject({ upcoming: [{ item: { id: second } }], both: [], apart: [], fresh: [] });
  await db`update users set settings = jsonb_set(settings, '{social}', '{"audience":"public"}') where id = ${owner}`;
  const stranger = await profileRows(home, 'fixture-owner');
  expect(stranger).toMatchObject({ both: [], apart: [], fresh: [] });
});

run('the owner sees the profile as a friend does, with nothing about that friend', async () => {
  const db = getSql();
  const as = () => profileTop(owner, 'fixture-owner', undefined, true);
  await db`update users set settings = jsonb_set(settings, '{social}', '{"sections":{"favourites":"private","ratings":"private"}}') where id = ${owner}`;
  const seen = await as();
  expect(seen).toMatchObject({ mine: false, favourites: [], canCompare: false, shares: { ratings: [], activity: expect.arrayContaining(['screen']), whole: true } });
  expect(JSON.stringify(seen)).not.toContain('fixture-friend');
  expect(await profileRows(owner, 'fixture-owner', undefined, true)).toMatchObject({ upcoming: [{ item: { id: second } }], best: [], both: [], apart: [], fresh: [] });
  await expect(profileTop(friend, 'fixture-owner', undefined, true)).rejects.toThrow('Profile not found');
  await db`update users set settings = jsonb_set(settings, '{social}', '{"audience":"private"}') where id = ${owner}`;
  expect(JSON.parse(JSON.stringify(await as()))).toEqual({ username: 'fixture-owner', closed: true });
  await db`update users set settings = jsonb_set(settings, '{social}', '{}') where id = ${owner}`;
});

run('without a favourite their highest stars give the picture, unless those are hidden', async () => {
  const db = getSql();
  await db`update tracking_state set favourite = false where user_id = ${owner}`;
  await db`update users set settings = settings || '{"profile":{},"social":{}}' where id = ${owner}`;
  expect(await read(friend)).toMatchObject({ picture: { id: first }, favourites: [] });
  await db`update users set settings = jsonb_set(settings, '{social}', '{"sections":{"ratings":"private"}}') where id = ${owner}`;
  expect(JSON.stringify(await read(friend))).not.toContain(first);
  await db`update tracking_state set favourite = true where user_id = ${owner}`;
  await db`update users set settings = settings || ${{ profile: { displayName: 'Fixture', bio: 'After', backgroundMediaId: first, top: { as: 'picture', since: false, friends: true, now: false } }, social: {} }}::jsonb where id = ${owner}`;
});

run('a hidden favourite never becomes a profile picture, colour or poster through another read', async () => {
  const db = getSql();
  for (const privacy of [{ sections: { favourites: 'private' } }, { categories: { screen: 'private' } }]) {
    await db`update users set settings = jsonb_set(settings, '{social}', ${privacy}::jsonb) where id = ${owner}`;
    const shared = await read(friend);
    expect(shared).toMatchObject({ favourites: [], name: 'Fixture' });
    expect(JSON.stringify(shared)).not.toContain(first);
    const classic = await profileData(owner, {}, new Date(), friend);
    expect(classic.profile.backgroundMediaId).toBeUndefined();
    expect(classic.background).toBeNull();
    const [settings] = await db`select settings->'profile' as profile from users where id = ${owner}`;
    expect(await profileBackground(owner, friend, settings.profile)).toBeNull();
    expect((await friends(friend))[0].backgroundWorkId).toBeNull();
    expect(await read(owner)).toMatchObject({ picture: { id: first } });
  }
  await db`update users set settings = jsonb_set(settings, '{social}', '{"audience":"private"}') where id = ${owner}`;
  expect(JSON.parse(JSON.stringify(await read(friend)))).toEqual({ username: 'fixture-owner', closed: true });
  await expect(profileRows(friend, 'fixture-owner')).rejects.toThrow('private');
  // Asking tells the owner once, and is over as soon as the profile is open.
  const asks = async () => (await notificationInbox(person)).items.filter(item => item.kind === 'profile-ask');
  const person = { id: owner, username: 'fixture-owner', role: 'member' } as unknown as Parameters<typeof notificationInbox>[0];
  const ask = { username: 'fixture-owner' };
  await expect(askProfile(home, ask)).rejects.toThrow('Profile not found');
  await Promise.all([askProfile(friend, ask), askProfile(friend, ask)]);
  expect(await read(friend)).toMatchObject({ closed: true, asked: true });
  expect(await asks()).toMatchObject([{ actor: { username: 'fixture-friend' }, media: null }]);
  await db`update users set settings = jsonb_set(settings, '{social}', '{"audience":"friends"}') where id = ${owner}`;
  expect(await asks()).toEqual([]);
  await expect(askProfile(friend, ask)).rejects.toThrow('open');
  await db`update users set password_hash = null where id = ${owner}`;
  await expect(read(friend)).rejects.toThrow('Profile not found');
  await expect(updateProfile(owner, top)).rejects.toThrow();
});

run('without Social everyone still has their own page, which nobody else sees', async () => {
  const db = getSql(), name = 'fixture-owner';
  await db`update users set password_hash = 'fixture', settings = ${{ features: { social: false }, profile: { displayName: 'Fixture' } }}::jsonb where id = ${owner}`;
  const own = await read(owner);
  expect(own).toMatchObject({ mine: true, friend: false, name: 'Fixture', friends: undefined, since: expect.any(String) });
  if (own.closed) throw new Error('Missing owner access');
  expect(own.favourites.map(item => item.id).sort()).toEqual([first, second].sort());
  expect((await profileRows(owner, name)).best.map(item => item.id)).toContain(first);
  expect((await profileLately(owner, name)).items.length).toBeGreaterThan(0);
  await updateProfile(owner, { ...top, as: 'wall', bio: 'Mine' });
  expect(await read(owner)).toMatchObject({ as: 'wall', story: 'Mine' });
  // Neither a friend from before nor a stranger, however open they once left it.
  await db`update users set settings = jsonb_set(settings, '{social}', '{"audience":"public"}') where id = ${owner}`;
  for (const viewer of [friend, home]) for (const ask of [read, (who: string) => profileRows(who, name), (who: string) => profileLately(who, name)]) await expect(ask(viewer)).rejects.toThrow();
  // And they see nobody else's.
  await expect(profileTop(owner, 'fixture-friend')).rejects.toThrow();
  await expect(profileLately(owner, 'fixture-friend')).rejects.toThrow();
  await expect(profileTop(owner, name, undefined, true)).rejects.toThrow();
});
