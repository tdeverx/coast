import * as v from 'valibot';
import { booksLike, chooseBook } from '#lib/audiobooks/link.server.js';
import { audiobook, audiobookCover, audiobookOf, keepPlace, streamAudiobook } from '#lib/audiobooks/query.server.js';
import { AppError } from '#lib/server/security/errors.js';
import { uuid, type ApiContext } from './context.server';

export async function handleAudiobooks({ uid, user, path, method, body, url, request }: ApiContext): Promise<Response | undefined> {
  if (path[0] !== 'audiobooks') return;
  if (path[1] === 'of' && path.length === 3 && method === 'GET') return Response.json(await audiobookOf(uid, uuid(path[2])));
  const id = uuid(path[1]);
  if (path.length === 2 && method === 'GET') return Response.json(await audiobook(uid, id));
  if (path[2] === 'cover' && path.length === 3 && method === 'GET') return audiobookCover(uid, id, request);
  if (path[2] === 'files' && path.length === 4 && ['GET', 'HEAD'].includes(method)) return streamAudiobook(uid, id, v.parse(v.pipe(v.string(), v.regex(/^\d{1,5}$/), v.transform(Number)), path[3]), request);
  if (path[2] === 'place' && path.length === 3 && method === 'POST') return Response.json(await keepPlace(uid, id, body));
  // Which book it is counts for everyone on this server.
  if ((path[2] === 'books' || path[2] === 'book') && path.length === 3) {
    if (user.role !== 'admin') throw new AppError(403, 'A Coast admin can say which book this is.');
    await audiobook(uid, id);
    if (path[2] === 'books' && method === 'GET') return Response.json(await booksLike(id, url.searchParams.get('q') ?? undefined));
    if (path[2] === 'book' && method === 'POST') return Response.json(await chooseBook(id, body));
  }
  throw new AppError(404, 'Action not found.');
}
