import { beforeAll, expect, test } from 'bun:test';
import { rate } from '../src/lib/core/ratings/service.server';
import { setRewatch } from '../src/lib/core/tracking/rewatch.server';
import { contentRevision } from '../src/lib/server/content-revision.server';
import { getSql } from '../src/lib/server/db';
import { notificationInbox, notificationToasts, notificationUnread } from '../src/lib/server/notifications/inbox';
import { react } from '../src/lib/social/service.server';
import { conversation, wordCards } from '../src/lib/social/words.server';
import { writeWord } from '../src/lib/social/write.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const author = crypto.randomUUID(), reader = crypto.randomUUID(), third = crypto.randomUUID();
const movie = crypto.randomUUID(), other = crypto.randomUUID();
const title = (viewer: string, workId: string = movie) => conversation(viewer, workId, { view: 'title' });
const comments = (viewer: string, page = 1) => conversation(viewer, movie, { view: 'comments', page });
const comment = (who: string, body: string, parentId?: string) => writeWord(who, { kind: 'comment', workId: movie, body, parentId });
const review = (who: string, stars: number, body?: string) => writeWord(who, { kind: 'review', workId: movie, stars, body });
const feel = (viewer: string, targetId: string, emoji: string | null) => react(viewer, { targetKind: 'word', targetId, emoji });

async function position(id: string, at: number, finished = false) {
  await getSql()`insert into tracking_state(user_id, media_id, position_seconds, watched) values (${id}, ${movie}, ${at}, ${finished})
    on conflict(user_id, media_id) do update set position_seconds = excluded.position_seconds, watched = excluded.watched`;
}

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql();
  for (const [i, id] of [author, reader, third].entries()) {
    await db`insert into users(id, username, settings) values (${id}, ${'critic' + i}, '{"social":{"audience":"public"}}')`;
  }
  for (const friend of [reader, third]) {
    await db`insert into friendships(user_a, user_b, requested_by, state)
      values (least(${author}::uuid, ${friend}::uuid), greatest(${author}::uuid, ${friend}::uuid), ${friend}, 'accepted')`;
  }
  await db`insert into media(id, kind, title) values (${movie}, 'movie', 'First film'), (${other}, 'movie', 'Another film')`;
  await db`insert into movies(media_id) values (${movie}), (${other})`;
});

run('an open conversation refreshes for accepted friends on insert, edit and removal', async () => {
  const db = getSql();
  const revision = async (id: string) => (await contentRevision(id)).social;
  const before = await revision(author);
  const stranger = await revision(third);
  const { id } = await comment(reader, 'Near the start');
  const added = await revision(author);
  expect(added).not.toBe(before);
  await db`update social_words set body = 'At the start' where id = ${id}`;
  const edited = await revision(author);
  expect(edited).not.toBe(added);
  await db`delete from social_words where id = ${id}`;
  expect(await revision(author)).not.toBe(edited);
  expect(await revision(third)).toBe(stranger);
});

run('only reached words cross the HTTP boundary, including answers, profiles and Friends', async () => {
  const db = getSql();
  const { handler } = await import('../src/lib/server/api/index.server');
  const get = async (path: string, user: string | null = reader) => {
    const url = new URL('https://example.invalid/api/social/words?' + path);
    return handler({ request: new Request(url), url, params: { path: 'social/words' },
      locals: { user: user && { id: user, username: 'critic1', role: 'user', settings: {} } } } as Parameters<typeof handler>[0]);
  };
  await position(author, 19);
  const first = await comment(author, 'At the beginning');
  await position(author, 120);
  const future = await comment(author, 'SPOILER further into the film');
  await comment(author, 'SPOILER answer', future.id);
  await position(reader, 119);
  const own = await title(author);
  expect(own.words.map(w => w.place.at)).toEqual([19, 120]);
  for (const path of ['view=title&workId=' + movie, 'view=comments&workId=' + movie,
    'view=comments&firstPage=1&page=3&workId=' + movie, 'view=profile&ownerId=' + author, 'view=friends']) {
    const response = await get(path);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toContain('no-store');
    const raw = await response.text();
    expect(raw).not.toContain('SPOILER');
    expect(raw).not.toContain(future.id);
    const result = JSON.parse(raw);
    expect(result.words.map((w: { id: string }) => w.id)).toEqual([first.id]);
    expect(result.waiting).toEqual({ [movie]: 1 });
  }
  expect((await get('view=comments&workId=' + movie + '&ahead=true')).status).toBe(400);
  expect((await get('view=comments&workId=' + movie + '&firstPage=1&page=4')).status).toBe(400);
  expect((await get('view=comments&workId=' + movie + '&firstPage=3&page=2')).status).toBe(400);
  expect((await get('view=comments&workId=' + movie, null)).ok).toBe(false);
  await expect(comment(reader, 'Jump ahead', future.id)).rejects.toThrow('unavailable');
  await expect(feel(reader, future.id, '😂')).rejects.toThrow('unavailable');
  await expect(writeWord(reader, { kind: 'comment', workId: movie, at: 1, userId: author, body: 'Forged' })).rejects.toThrow();
  await expect(writeWord(reader, { kind: 'comment', workId: other, parentId: first.id, body: 'Wrong title' })).rejects.toThrow();
  await position(reader, 120);
  expect((await comments(reader)).words.map(w => w.body)).toEqual(['At the beginning', 'SPOILER further into the film', 'SPOILER answer']);
  const answer = await comment(reader, 'An answer', first.id);
  await feel(author, answer.id, '❤️');
  await feel(author, answer.id, '🔥');
  const heard = await comments(reader);
  expect(heard.words[1]).toMatchObject({ parentId: first.id, mine: true, reactions: [{ emoji: '🔥', count: 1 }] });
  expect(JSON.stringify(await comments(third))).not.toContain('An answer');
  await position(third, 120);
  expect(JSON.stringify(await comments(third))).not.toContain('An answer');
  await db`update friendships set state = 'removed' where requested_by = ${reader}`;
  expect((await comments(reader)).words).toEqual([]);
  expect((await comments(reader)).waiting).toEqual({});
  expect((await wordCards(reader, { ownerId: author })).words).toEqual([]);
  await expect(feel(reader, first.id, '😂')).rejects.toThrow('unavailable');
  await db`update friendships set state = 'accepted' where requested_by = ${reader}`;
  await db`update users set settings = '{"social":{"audience":"private"}}' where id = ${author}`;
  expect((await comments(reader)).words).toEqual([]);
  expect((await comments(author)).words.length).toBeGreaterThan(0);
  await db`update users set settings = '{}' where id = ${author}`;
});

run('there is one review per author and title, with the same stars and no review text or replies before completion', async () => {
  const db = getSql();
  await position(reader, 0);
  await position(author, 0, true);
  const a = await review(author, 3.5, 'AFTER THE END');
  const b = await review(author, 4);
  expect(a.id).toBe(b.id);
  await comment(author, 'AFTER THE END too', a.id);
  const read = () => conversation(reader, movie, { view: 'review', reviewId: a.id });
  for (const result of [await read(), await title(reader), await wordCards(reader, {}), await wordCards(reader, { ownerId: author })]) {
    expect(JSON.stringify(result)).not.toContain('AFTER THE END');
    expect(result.words.find(word => word.id === a.id)).toMatchObject({ kind: 'review', stars: 4, body: null, sealed: true });
  }
  expect((await comments(reader)).words.every(w => w.id !== a.id)).toBe(true);
  await expect(comment(reader, 'An early answer', a.id)).rejects.toThrow('unavailable');
  await position(reader, 0, true);
  expect((await read()).words.map(w => w.body)).toEqual(['AFTER THE END', 'AFTER THE END too']);
  await setRewatch(reader, { mediaId: movie, startedAt: new Date().toISOString() });
  expect((await read()).words.map(w => w.body)).toEqual(['AFTER THE END', 'AFTER THE END too']);
  expect((await comments(reader)).words.map(w => w.body)).toContain('SPOILER further into the film');
  await db`insert into tracking_events(user_id, media_id, action, position_seconds) values (${reader}, ${movie}, 'progress', 9)`;
  const fresh = await comment(reader, 'Rewatching the start');
  const again = await comments(reader);
  expect(again.words.find(w => w.id === fresh.id)?.place).toMatchObject({ at: 9, finished: false });
  expect(again.waiting).toEqual({});
  expect((await read()).words[0]).toMatchObject({ canReply: true, body: 'AFTER THE END' });
  await setRewatch(reader, { mediaId: movie, startedAt: null });
  await db`update ratings set value = 4.5 where user_id = ${author} and media_id = ${movie}`;
  expect((await read()).words[0].stars).toBe(4.5);
  await expect(review(reader, 0.3, 'Invalid stars')).rejects.toThrow();
  const saved = await Promise.all([review(reader, 4), review(reader, 3, 'A review')]);
  expect(saved[0].id).toBe(saved[1].id);
  expect((await title(reader)).words.filter(w => w.kind === 'review' && w.mine)).toHaveLength(1);
  await db`alter table social_words add constraint test_rejected_body check (body <> 'Reject this text')`;
  try {
    await expect(review(author, 1, 'Reject this text')).rejects.toThrow();
    expect((await read()).words[0]).toMatchObject({ stars: 4.5, body: 'AFTER THE END' });
  } finally {
    await db`alter table social_words drop constraint test_rejected_body`;
  }
});

run('removing stars erases review text before the title can be rated again', async () => {
  const db = getSql();
  const stars = (value: number | null) => rate(author, { mediaId: movie, value });
  const read = async () => (await title(reader)).words.find(word => word.id === saved.id);
  const saved = await review(author, 4, 'Never republish me');
  await stars(3);
  expect(await read()).toMatchObject({ body: 'Never republish me', stars: 3 });
  await stars(null);
  expect(await read()).toBeUndefined();
  await stars(5);
  expect(await read()).toMatchObject({ body: null, stars: 5, sealed: false });
  expect(await db`select id from social_words where id = ${saved.id} and body is not null`).toHaveLength(0);
  expect((await title(reader)).words.find(word => word.kind === 'review' && word.mine)?.body).toBe('A review');
  await review(author, 4, 'Removed by a batch');
  await db`delete from ratings where user_id in (${reader}, ${author}) and media_id = ${movie}`;
  expect(await db`select body from social_words where kind = 'review' and body is not null and work_id = ${movie}`).toHaveLength(0);
  expect((await comments(reader)).words.map(word => word.body)).toContain('At the beginning');
});

run('moving a rating to a shared game preserves its text until the shared stars are removed', async () => {
  const db = getSql();
  const edition = crypto.randomUUID(), root = crypto.randomUUID();
  await db`insert into games(id, title) values (${root}, 'Game'), (${edition}, 'Game edition')`;
  await db`insert into ratings(user_id, media_id, value) values (${reader}, ${edition}, 4)`;
  await db`insert into social_words(user_id, work_id, kind, body) values (${reader}, ${edition}, 'review', 'Edition review')`;
  const text = async () => (await db`select body from social_words where work_id = ${edition}`)[0].body;
  await db`update games set group_root_id = ${root} where id = ${edition}`;
  await db`insert into ratings(user_id, media_id, value) values (${reader}, ${root}, 4)`;
  await db`delete from ratings where user_id = ${reader} and media_id = ${edition}`;
  expect(await text()).toBe('Edition review');
  await db`delete from ratings where user_id = ${reader} and media_id = ${root}`;
  expect(await text()).toBeNull();
});

const remove = (user: string, id: string) => changeWord(user, id, 'DELETE');
const edit = (user: string, id: string, body: unknown) => changeWord(user, id, 'PATCH', body);

async function changeWord(user: string, id: string, method: 'DELETE' | 'PATCH', body?: unknown) {
  const { handler } = await import('../src/lib/server/api/index.server');
  const path = 'social/words/' + id;
  const url = new URL('https://example.invalid/api/v1/' + path);
  const request = new Request(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return handler({ request, url, params: { path },
    locals: { user: { id: user, username: 'critic', role: 'user', settings: {} } } } as Parameters<typeof handler>[0]);
}

run('deleting a comment erases only its words and reactions, keeping answers at the same place and audience', async () => {
  const db = getSql();
  const workId = crypto.randomUUID();
  await db`insert into media(id, kind, title) values (${workId}, 'movie', 'The last scene')`;
  await db`insert into movies(media_id) values (${workId})`;
  await db`insert into tracking_state(user_id, media_id, position_seconds)
    values (${author}, ${workId}, 27), (${reader}, ${workId}, 65), (${third}, ${workId}, 48)`;
  const say = (who: string, body: string, parentId?: string) => writeWord(who, { workId, kind: 'comment', body, parentId });
  const read = (who: string) => conversation(who, workId, { view: 'comments' });
  const root = await say(author, 'Erase this');
  const reply = await say(reader, 'Keep my answer', root.id);
  await feel(reader, root.id, '😂');
  await feel(author, reply.id, '❤️');
  expect((await remove(reader, root.id)).status).toBe(404);
  expect((await remove(author, 'invalid')).status).toBe(400);
  expect((await read(author)).words.map(word => word.body)).toEqual(['Erase this', 'Keep my answer']);
  expect((await remove(author, root.id)).ok).toBe(true);
  expect(await db`select from social_words where body = 'Erase this'`).toHaveLength(0);
  expect((await edit(author, root.id, { body: 'Do not revive' })).status).toBe(404);
  expect(await db`select from social_reactions where target_id = ${root.id}`).toHaveLength(0);
  for (const result of [await read(author), await read(reader), await title(author, workId)]) {
    expect(result.words).toHaveLength(1);
    expect(result.words[0]).toMatchObject({ id: reply.id, body: 'Keep my answer', place: { at: 27 }, reactions: [{ emoji: '❤️' }] });
  }
  expect((await wordCards(reader, { ownerId: author })).words.some(word => word.id === root.id)).toBe(false);
  expect((await read(third)).words).toHaveLength(0);
  await expect(feel(reader, root.id, '🔥')).rejects.toThrow('unavailable');
  await expect(say(reader, 'Answer to deleted words', root.id)).rejects.toThrow('unavailable');
  const another = await say(author, 'A second answer', reply.id);
  await db`update tracking_state set position_seconds = 26 where media_id = ${workId} and user_id = ${reader}`;
  const before = await read(reader);
  expect(before.words).toHaveLength(0);
  expect(before.waiting).toEqual({ [workId]: 1 });
  expect(JSON.stringify(before)).not.toContain('A second answer');
  expect((await remove(reader, reply.id)).ok).toBe(true);
  expect((await read(author)).words[0]).toMatchObject({ id: another.id, body: 'A second answer', place: { at: 27 } });
  expect((await remove(author, another.id)).ok).toBe(true);
  expect(await db`select from social_words where work_id = ${workId}`).toHaveLength(0);
  expect((await read(reader)).waiting).toEqual({});

  // A friend of the replier alone cannot discover even a count at the erased place.
  const privateRoot = await say(reader, 'Only for my audience');
  await say(author, 'My answer stays in the same audience', privateRoot.id);
  await remove(reader, privateRoot.id);
  expect((await title(reader, workId)).words[0]?.body).toBe('My answer stays in the same audience');
  for (const result of [await read(third), await title(third, workId)]) {
    expect(result.words).toEqual([]);
    expect(result.waiting).toEqual({});
  }
});

run('an author can erase review text without changing stars or deleting another person’s reply', async () => {
  const saved = await review(author, 4, 'Retire these words');
  const answer = await comment(reader, 'Still here', saved.id);
  expect((await remove(reader, saved.id)).status).toBe(404);
  expect((await edit(author, saved.id, { body: 'Not a comment' })).status).toBe(404);
  expect((await remove(author, saved.id)).ok).toBe(true);
  const after = await conversation(reader, movie, { view: 'review', reviewId: saved.id });
  expect(after.words[0]).toMatchObject({ body: null, stars: 4, sealed: false });
  expect(after.words.find(word => word.id === answer.id)?.body).toBe('Still here');
});

run('only the author can change a comment, at its original place, without resending a notification', async () => {
  const db = getSql();
  const root = await comment(author, 'The first draft');
  const reply = await comment(reader, 'Answer to correct', root.id);
  await feel(reader, root.id, '🔥');
  const before = (await comments(reader)).words.find(word => word.id === root.id)!;
  const notices = () => db`select id, created_at from notifications where data->>'subjectId' = ${reply.id}`;
  const sent = await notices();
  expect(sent).toHaveLength(1);
  expect((await edit(reader, root.id, { body: 'Somebody else' })).status).toBe(404);
  for (const invalid of [{ body: '' }, { body: 'x'.repeat(2001) }, { body: 'Moved', at: 1 }, { body: 'Other', workId: other }]) {
    expect((await edit(author, root.id, invalid)).status).toBe(400);
  }
  expect((await edit(author, root.id, { body: '  Correction  ' })).ok).toBe(true);
  expect((await edit(reader, reply.id, { body: 'Corrected answer' })).ok).toBe(true);
  const after = await comments(reader);
  expect(after.words.find(word => word.id === root.id)).toEqual({ ...before, body: 'Correction' });
  expect(after.words.find(word => word.id === reply.id)).toMatchObject({ body: 'Corrected answer', parentId: root.id });
  expect(await notices()).toEqual(sent);
  await db`update friendships set state = 'removed' where requested_by = ${reader}`;
  expect((await edit(reader, reply.id, { body: 'Cannot answer now' })).status).toBe(404);
  await db`update friendships set state = 'accepted' where requested_by = ${reader}`;
});

run('cascading account or title cleanup also removes reactions to answers without changing viewing history', async () => {
  const db = getSql();
  const word = await comment(reader, 'Another comment');
  const reply = await comment(author, 'Another reply', word.id);
  await feel(reader, reply.id, '😂');
  await db`delete from social_words where id = ${word.id}`;
  expect(await db`select from social_reactions where target_id = ${reply.id}`).toHaveLength(0);
  expect(await db`select from social_words where id = ${reply.id}`).toHaveLength(0);
  expect(await db`select from tracking_state where user_id = ${reader} and media_id = ${movie} and watched`).toHaveLength(1);
});

run('refreshing the pages already read preserves their order and drops words that are no longer shared', async () => {
  const db = getSql();
  const workId = crypto.randomUUID();
  await db`insert into media(id, kind, title) values (${workId}, 'movie', 'Long conversation')`;
  await db`insert into movies(media_id) values (${workId})`;
  await db`insert into social_words(user_id, work_id, kind, body, created_at)
    select ${author}, ${workId}, 'comment', concat('Line ', i), now() + i * interval '1 second'
    from generate_series(1, 182) i`;
  const read = (page: number, firstPage?: number) => conversation(reader, workId, { view: 'comments', page, firstPage });
  const first = await read(1), second = await read(2), thirdPage = await read(3);
  expect(first.words).toHaveLength(60);
  const refreshed = await read(3, 1);
  expect(refreshed.more).toBe(true);
  expect(refreshed.words).toEqual([...first.words, ...second.words, ...thirdPage.words]);
  const end = await read(4, 3);
  expect(end.more).toBe(false);
  expect(end.words.map(word => word.body)).toEqual(Array.from({ length: 62 }, (_, i) => 'Line ' + (i + 121)));
  await db`update users set settings = '{"social":{"audience":"private"}}' where id = ${author}`;
  expect(await read(3, 1)).toMatchObject({ words: [], waiting: {}, more: false });
  await db`update users set settings = '{}' where id = ${author}`;
});

run('the next page never contributes a visible or waiting card to this one', async () => {
  const db = getSql();
  const speaker = crypto.randomUUID();
  await db`insert into users(id, username) values (${speaker}, 'critic-pages')`;
  await db`insert into friendships(user_a, user_b, requested_by, state)
    values (least(${speaker}::uuid, ${reader}::uuid), greatest(${speaker}::uuid, ${reader}::uuid), ${reader}, 'accepted')`;
  await db`insert into social_words(user_id, work_id, kind, body, at, created_at)
    select ${speaker}, ${other}, 'comment', concat('Line ', i), case when i in (5, 61) then 20 end,
      now() - i * interval '1 second' from generate_series(1, 62) i`;
  const first = await wordCards(reader, { ownerId: speaker });
  expect(first.words).toHaveLength(59);
  expect(first).toMatchObject({ waiting: { [other]: 1 }, more: true });
  const second = await wordCards(reader, { ownerId: speaker, page: 2 });
  expect(second.words.map(w => w.body)).toEqual(['Line 62']);
  expect(second).toMatchObject({ waiting: { [other]: 1 }, more: false });
});

const person = (id: string) => ({ id, username: id, role: 'user' as const, email: null, settings: {} });
const replies = async (id: string) => (await notificationInbox(person(id), { segment: 'social' })).items
  .filter(item => item.kind === 'word-reply' && item.media?.id === other);

run('only the person answered hears about a reply, without the words, while both people still have access', async () => {
  const db = getSql();
  const say = (who: string, body: string, parentId?: string) => writeWord(who, { kind: 'comment', workId: other, body, parentId });
  const root = await say(author, 'The question');
  const before = await notificationUnread(person(author));
  await say(author, 'My own answer', root.id);
  expect(await replies(author)).toHaveLength(0);
  const answer = await say(reader, 'Never quote this', root.id);
  expect(await replies(author)).toMatchObject([{ actor: { id: reader }, subjectId: answer.id, body: null }]);
  expect(await notificationUnread(person(author))).toBe(before + 1);
  expect(await replies(third)).toHaveLength(0);
  const toasts = await notificationToasts(person(author), true);
  expect(toasts.some(item => item.kind === 'word-reply' && item.media?.id === other)).toBe(true);
  for (const notices of [toasts, await replies(author), await db`select * from notifications where user_id = ${author}`]) {
    expect(JSON.stringify(notices)).not.toContain('Never quote this');
    expect(JSON.stringify(notices)).not.toContain('The question');
  }
  const next = await say(author, 'Answer one particular reply', answer.id);
  expect((await replies(reader)).map(item => item.subjectId)).toEqual([next.id]);
  await db`update users set settings = '{"social":{"audience":"private"}}' where id = ${reader}`;
  expect(await replies(author)).toHaveLength(0);
  expect(await replies(reader)).toHaveLength(0);
  await db`update users set settings = '{}' where id = ${reader}`;
  await db`update friendships set state = 'removed' where requested_by = ${reader}`;
  expect(await replies(author)).toHaveLength(0);
  expect((await notificationToasts(person(author), true)).some(item => item.kind === 'word-reply' && item.media?.id === other)).toBe(false);
  await db`update friendships set state = 'accepted' where requested_by = ${reader}`;
  expect(await replies(author)).toHaveLength(1);
  expect((await remove(reader, answer.id)).ok).toBe(true);
  expect(await replies(author)).toHaveLength(0);
  expect(await replies(reader)).toHaveLength(0);
  expect(await notificationUnread(person(author))).toBe(before);
  await db`update users set settings = '{"social":{"notifications":{"reaction":false}}}' where id = ${author}`;
  await say(reader, 'Quiet please', root.id);
  expect(await replies(author)).toHaveLength(0);
  await db`update users set settings = '{"notices":{"how":{"reactions":"keep"}}}' where id = ${author}`;
  await say(reader, 'Only in Activity', root.id);
  expect(await replies(author)).toMatchObject([{ said: true }]);
  expect((await remove(author, root.id)).ok).toBe(true);
  expect(await replies(author)).toHaveLength(0);
  await db`update users set settings = '{}' where id = ${author}`;
});

run('a notice from a review goes back to that review and disappears with its stars', async () => {
  const db = getSql();
  await db`insert into tracking_state(user_id, media_id, watched) values (${reader}, ${other}, true), (${author}, ${other}, true)`;
  const saved = await writeWord(author, { kind: 'review', workId: other, stars: 3, body: 'My conclusion' });
  const answer = await writeWord(reader, { kind: 'comment', workId: other, body: 'My answer', parentId: saved.id });
  expect(await replies(author)).toMatchObject([{ subjectId: answer.id, reviewId: saved.id, replyTo: 'review', body: null }]);
  await rate(author, { mediaId: other, value: null });
  expect(await replies(author)).toHaveLength(0);
});

run('finishing a recording opens the book review and its replies, without opening other editions’ comments', async () => {
  const db = getSql();
  const reviewer = crypto.randomUUID();
  await db`insert into users(id, username) values (${reviewer}, 'critic-audio')`;
  await db`insert into friendships(user_a, user_b, requested_by, state)
    values (least(${reviewer}::uuid, ${reader}::uuid), greatest(${reviewer}::uuid, ${reader}::uuid), ${reader}, 'accepted')`;
  const book = crypto.randomUUID(), source = crypto.randomUUID(), audio = crypto.randomUUID(), alternate = crypto.randomUUID();
  await db`insert into system_settings(key, value) values ('coast', '{"experimentalBooks":true}')
    on conflict(key) do update set value = system_settings.value || excluded.value`;
  await db`insert into works(id, category, kind) values (${book}, 'book', 'book')`;
  await db`insert into reading_works(id, provider, external_id, kind, title, source_url)
    values (${book}, 'openlibrary', 'OL1W', 'book', 'A novel', 'https://example.invalid')`;
  await db`insert into provider_instances(id, provider, name, base_url) values (${source}, 'jellyfin', 'Books', 'https://example.invalid')`;
  await db`insert into audiobooks(id, instance_id, key, title, seconds, work_id) values
    (${audio}, ${source}, 'first', 'One recording', 500, ${book}), (${alternate}, ${source}, 'other', 'Another', 600, ${book})`;
  await db`insert into audiobook_progress(user_id, audiobook_id, seconds) values (${reader}, ${audio}, 490)`;
  await db`insert into social_words(user_id, work_id, kind, body, place_id, at) values
    (${reviewer}, ${book}, 'comment', 'A page', null, 3),
    (${reviewer}, ${book}, 'comment', 'Another reading', ${alternate}, 3),
    (${reviewer}, ${book}, 'comment', 'This recording', ${audio}, 499)`;
  const saved = await writeWord(reviewer, { kind: 'review', workId: book, stars: 4, body: 'The ending' });
  const read = () => conversation(reader, book, { view: 'review', reviewId: saved.id });
  const answer = () => writeWord(reader, { kind: 'comment', workId: book, body: 'I heard it too', parentId: saved.id });
  expect((await read()).words[0]).toMatchObject({ sealed: true, body: null, canReply: false });
  await expect(answer()).rejects.toThrow('unavailable');
  await db`update audiobook_progress set seconds = 500, finished_at = now() where audiobook_id = ${audio}`;
  expect((await read()).words[0]).toMatchObject({ body: 'The ending', canReply: true });
  await answer();
  await db`update audiobook_progress set seconds = 1, finished_at = null where audiobook_id = ${audio}`;
  expect((await read()).words.map(w => w.body)).toEqual(['The ending', 'I heard it too']);
  const cards = await wordCards(reader, { ownerId: reviewer });
  expect(cards.words.find(w => w.id === saved.id)?.body).toBe('The ending');
  const lines = await conversation(reader, book, { view: 'comments' });
  expect(lines.words.map(w => w.body)).toEqual(['This recording']);
  expect(lines.waiting[book]).toBe(2);
});
