import { expect, test } from 'bun:test';
import { getSql } from '../src/lib/server/db';
import { workFriends } from '../src/lib/social/queries.server';
import { friendHighlights } from '../src/lib/social/highlights.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;

run('weekly counts, invitations to review and incoming recommendations respect the viewer and current friendships', async () => {
  const me = crypto.randomUUID(), friend = crypto.randomUUID(), stranger = crypto.randomUUID();
  const movie = crypto.randomUUID(), other = crypto.randomUUID();
  const db = getSql();
  await db`insert into users(id, username, settings) values (${me}, 'viewer', '{}'), (${friend}, 'friend', '{}'),
    (${stranger}, 'stranger', '{"social":{"audience":"public"}}')`;
  await db`insert into friendships(user_a, user_b, requested_by, state)
    values (least(${me}::uuid, ${friend}::uuid), greatest(${me}::uuid, ${friend}::uuid), ${me}, 'accepted')`;
  await db`insert into media(id, kind, title) values (${movie}, 'movie', 'The film'), (${other}, 'movie', 'Another')`;
  await db`insert into movies(media_id) values (${movie}), (${other})`;
  for (const id of [me, friend, stranger]) {
    await db`insert into social_activity(user_id, work_id, event_kind, section, source, source_key, occurred_at) values
      (${id}, ${movie}, 'watch', 'activity', 'coast', 'first', now()),
      (${id}, ${movie}, 'watch', 'activity', 'coast', 'again', now()),
      (${id}, ${other}, 'watch', 'activity', 'coast', 'last-week', now() - interval '8 days')`;
  }
  await db`insert into social_recommendations(sender_id, recipient_id, work_id) values
    (${friend}, ${me}, ${other}), (${stranger}, ${me}, ${movie}), (${me}, ${friend}, ${movie})`;
  const group = await friendHighlights(me);
  expect(group.week).toEqual([{ id: movie, people: ['friend', 'viewer'] }]);
  expect(group.review).toBe(movie);
  expect(group.sent.map(it => it.username)).toEqual(['friend']);
  expect(group.titles[other]?.title).toBe('Another');
  await db`insert into social_words(user_id, work_id, kind) values (${me}, ${movie}, 'review')`;
  await db`update users set settings = '{"social":{"sections":{"activity":"private"}}}' where id = ${friend}`;
  const quiet = await friendHighlights(me);
  expect(quiet.review).toBe(other);
  expect(quiet.week).toEqual([]);
  await db`update friendships set state = 'removed' where requested_by = ${me}`;
  expect((await friendHighlights(me)).sent).toEqual([]);
});

run('a friend near you in a show, a night that was a while ago and everyone who saw a title, each only as far as they share it', async () => {
  const me = crypto.randomUUID(), friend = crypto.randomUUID(), stranger = crypto.randomUUID(), show = crypto.randomUUID(), movie = crypto.randomUUID();
  const episodes = Array.from({ length: 5 }, () => crypto.randomUUID()), db = getSql();
  await db`insert into users(id, username, settings) values (${me}, 'near-me', '{}'), (${friend}, 'near-friend', '{}'), (${stranger}, 'near-stranger', '{"social":{"audience":"public"}}')`;
  await db`insert into friendships(user_a, user_b, requested_by, state) values (least(${me}::uuid, ${friend}::uuid), greatest(${me}::uuid, ${friend}::uuid), ${me}, 'accepted')`;
  await db`insert into media(id, kind, title) values (${show}, 'show', 'The show'), (${movie}, 'movie', 'The night')`;
  await db`insert into shows(media_id) values (${show})`;
  await db`insert into movies(media_id) values (${movie})`;
  for (const [i, id] of episodes.entries()) {
    await db`insert into media(id, kind, title) values (${id}, 'episode', ${`Part ${i + 1}`})`;
    await db`insert into episodes(media_id, show_id, season_number, episode_number) values (${id}, ${show}, 1, ${i + 1})`;
  }
  const seen = (who: string, id: string) => db`insert into tracking_state(user_id, media_id, watched, last_watched_at) values (${who}, ${id}, true, now())`;
  await seen(me, episodes[0]!);
  await seen(friend, episodes[0]!);
  await seen(friend, episodes[1]!);
  await seen(stranger, episodes[0]!);
  const room = crypto.randomUUID();
  for (const who of [me, friend]) await db`insert into party_nights(room_id, user_id, media_id, started_at) values (${room}, ${who}, ${movie}, now() - interval '30 days')`;
  const open = await friendHighlights(me);
  expect(open.near).toEqual([{ id: show, username: 'near-friend', step: 'ahead' }]);
  expect(open.nights).toMatchObject([{ id: movie, username: 'near-friend' }]);
  expect(open.titles[show]?.title).toBe('The show');
  expect(await workFriends(me, show)).toMatchObject([{ username: 'near-friend', watched: false, episodes: 2 }]);
  expect(await workFriends(me, episodes[0]!)).toMatchObject([{ username: 'near-friend', watched: true }]);
  await db`update users set settings = '{"social":{"sections":{"progress":"private"}}}' where id = ${friend}`;
  expect((await friendHighlights(me)).near).toEqual([]);
  await db`update users set settings = '{"social":{"sections":{"activity":"private"}}}' where id = ${friend}`;
  expect((await friendHighlights(me)).near).toEqual([]);
  expect(await workFriends(me, show)).toEqual([]);
  await db`update friendships set state = 'removed' where requested_by = ${me}`;
  expect((await friendHighlights(me)).nights).toEqual([]);
});
