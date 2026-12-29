import * as v from 'valibot';
import { readJsonBody } from '#lib/server/security/request-body.js';
import { conversation, wordCards } from '#lib/social/words.server.js';
import { editComment, removeWord, writeWord } from '#lib/social/write.server.js';

const id = v.pipe(v.string(), v.uuid());
const page = v.optional(v.pipe(v.string(), v.toNumber(), v.integer(), v.minValue(1), v.maxValue(100000)));
const reading = v.variant('view', [
  v.strictObject({ view: v.literal('title'), workId: id }),
  v.strictObject({ view: v.literal('comments'), workId: id, page, firstPage: page }),
  v.strictObject({ view: v.literal('review'), workId: id, reviewId: id, page, firstPage: page }),
  v.strictObject({ view: v.literal('friends'), page }),
  v.strictObject({ view: v.literal('profile'), ownerId: id, page }),
]);

/** The authenticated account is always the reader, even on another person's profile. */
export async function handleWords(viewer: string, request: Request, params: URLSearchParams, wordId?: string) {
  const headers = { 'Cache-Control': 'private, no-store' };
  if (request.method === 'DELETE') {
    return Response.json(await removeWord(viewer, v.parse(id, wordId)), { headers });
  }
  if (request.method === 'PATCH') {
    return Response.json(await editComment(viewer, v.parse(id, wordId), await readJsonBody(request)), { headers });
  }
  if (request.method === 'POST') {
    return Response.json(await writeWord(viewer, await readJsonBody(request)), { headers });
  }
  const input = v.parse(reading, Object.fromEntries(params));
  const answer = input.view === 'friends' || input.view === 'profile'
    ? await wordCards(viewer, input, request.signal)
    : await conversation(viewer, input.workId, input, request.signal);
  return Response.json(answer, { headers });
}
