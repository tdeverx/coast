import { sql } from 'drizzle-orm';
import * as v from 'valibot';
import { ratingValueSchema } from '#lib/core/ratings/service.server.js';
import { getDb } from '#lib/server/db/index.js';
import { socialWords } from '#lib/server/db/schema.js';
import { requireFeatureInTransaction } from '#lib/server/features.js';
import { notify } from '#lib/server/notifications/index.js';
import { AppError } from '#lib/server/security/errors.js';
import { rateWithExports } from '#lib/sync/changes.server.js';
import { conversationTitle, requireReadableWord } from './word-access.server';
import { currentPlace, wordPlaces } from './word-place.server';

const id = v.pipe(v.string(), v.uuid());
const text = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(2000));
const inputSchema = v.variant('kind', [
  v.strictObject({ kind: v.literal('comment'), workId: id, body: text, parentId: v.optional(id) }),
  v.strictObject({ kind: v.literal('review'), workId: id, stars: v.nonNullable(ratingValueSchema), body: v.optional(text) }),
]);

/** Only the text can change. Do not move an existing comment to the writer's current place. */
export function editComment(userId: string, wordId: string, raw: unknown) {
  const { body } = v.parse(v.strictObject({ body: text }), raw);
  return getDb().transaction(async (tx) => {
    await requireFeatureInTransaction(tx, userId, 'social');
    await requireReadableWord(tx, userId, wordId, 'edit');
    await tx.execute(sql`update social_words set body = ${body}, edited_at = now() where id = ${wordId}`);
    return { id: wordId };
  });
}

/** Erase the words. Keep a root only for the rating or for other lines at its original place and audience. */
export function removeWord(userId: string, wordId: string) {
  return getDb().transaction(async (tx) => {
    await requireFeatureInTransaction(tx, userId, 'social');
    const [word] = await tx.execute<{ kind: string; parent_id: string | null }>(sql`
      select kind, parent_id from social_words
      where id = ${wordId} and user_id = ${userId} and body is not null for update`);
    if (!word) throw new AppError(404, 'This message is unavailable.');
    if (word.kind === 'review') {
      await tx.execute(sql`update social_words set body = null, edited_at = now() where id = ${wordId}`);
    } else {
      const [removed] = await tx.execute(sql`delete from social_words where id = ${wordId}
        and not exists (select from social_words where parent_id = ${wordId}) returning id`);
      if (!removed) {
        await tx.execute(sql`update social_words set body = null, edited_at = now() where id = ${wordId}`);
        await tx.execute(sql`delete from social_reactions where target_kind = 'word' and target_id = ${wordId}`);
      }
      if (word.parent_id) {
        await tx.execute(sql`delete from social_words where id = ${word.parent_id} and kind = 'comment'
          and body is null and not exists (select from social_words where parent_id = ${word.parent_id})`);
      }
    }
    return { id: wordId };
  });
}

/** Only the signed-in account and its actual progress decide who spoke and where. */
export async function writeWord(userId: string, raw: unknown) {
  const input = v.parse(inputSchema, raw);
  return getDb().transaction(async (tx) => {
    await requireFeatureInTransaction(tx, userId, 'social');
    const { id: workId } = await conversationTitle(tx, userId, input.workId);
    if (input.kind === 'review') {
      // Use the same stars as the title, with its normal history and export transaction.
      await rateWithExports(userId, { mediaId: workId, value: input.stars }, tx);
      const [saved] = await tx.insert(socialWords).values({ userId, workId, kind: 'review', body: input.body })
        .onConflictDoUpdate({
          target: [socialWords.userId, socialWords.workId],
          targetWhere: sql`kind = 'review'`,
          set: { body: input.body, editedAt: sql`now()` },
        }).returning({ id: socialWords.id });
      return saved;
    }

    if (input.parentId) {
      const parent = await requireReadableWord(tx, userId, input.parentId);
      if (parent.workId !== workId) throw new AppError(404, 'This message is unavailable.');
      const [saved] = await tx.insert(socialWords)
        .values({ userId, workId, kind: 'comment', body: input.body, parentId: parent.rootId })
        .returning({ id: socialWords.id });
      // The thread stays flat. Only the person whose line was selected gets the notice.
      if (parent.authorId !== userId) {
        await notify({
          userId: parent.authorId, kind: 'word-reply', sourceKey: `word-reply:${saved.id}`,
          title: `A friend answered your ${parent.kind}`,
          data: {
            actorId: userId, workId, subjectId: saved.id, targetId: input.parentId,
            reviewId: parent.rootKind === 'review' ? parent.rootId : undefined,
            destination: '/for-you?view=friends',
          },
        }, tx);
      }
      return saved;
    }

    const titles = sql`select id, kind from works where id = ${workId}`;
    const [saved] = await tx.execute<{ id: string }>(sql`
      with ${wordPlaces(userId, titles)}
      insert into social_words (user_id, work_id, kind, body, place_id, at, finished)
      select ${userId}, ${workId}, 'comment', ${input.body}, here.place_id, here.at, coalesce(here.finished, false)
      from (${titles}) t left join lateral (${currentPlace(sql`t.id`)}) here on true
      returning id`);
    if (!saved) throw new AppError(404, 'This title is unavailable.');
    return saved;
  });
}
