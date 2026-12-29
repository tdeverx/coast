import { expect, test } from 'bun:test';
import { getSql } from '../src/lib/server/db';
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
