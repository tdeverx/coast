// What someone may hear, where they are in it, and the sound itself. Everything asks first whether this account may.
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import * as v from 'valibot';
import { updateReading } from '#lib/core/reading/service.server.js';
import { jellyfinAuthorization } from '#lib/providers/jellyfin/adapter.server.js';
import { getJellyfin } from '#lib/providers/jellyfin/connection.server.js';
import { instanceFetchConfig } from '#lib/providers/instances.server.js';
import { serverArtwork } from '#lib/providers/server-artwork.server.js';
import { getDb } from '#lib/server/db/index.js';
import { audiobookAccess, audiobookFiles, audiobookProgress, audiobooks, providerConnections, providerInstances, readingProgress } from '#lib/server/db/schema.js';
import { requireEnabledCategory } from '#lib/server/experimental.js';
import { requireFeature } from '#lib/server/features.js';
import { decryptCredential } from '#lib/server/security/credentials.js';
import { AppError } from '#lib/server/security/errors.js';
import { secureProviderFetch } from '#lib/server/security/provider-fetch.js';
import type { MediaCardPresentation } from '#lib/ui/types.js';
import { heardBy } from './access.server';
import { chaptersOf, ENDS, type AudiobookAnswer } from './model';

const art = ({ id, coverItem }: { id: string; coverItem: string | null }) => (coverItem ? `/api/v1/audiobooks/${id}/cover` : undefined);

/** The one asked for, and by which account it is heard. */
async function heard(userId: string, id: string) {
  const [found] = await getDb().select({ book: audiobooks, connectionId: audiobookAccess.connectionId }).from(audiobooks)
    .innerJoin(audiobookAccess, and(eq(audiobookAccess.audiobookId, audiobooks.id), eq(audiobookAccess.userId, userId)))
    .innerJoin(providerConnections, and(eq(providerConnections.id, audiobookAccess.connectionId), eq(providerConnections.userId, userId), eq(providerConnections.status, 'connected')))
    .innerJoin(providerInstances, and(eq(providerInstances.id, providerConnections.instanceId), eq(providerInstances.enabled, true)))
    .where(and(eq(audiobooks.id, id), sql`${audiobooks.id} in (${heardBy(userId)})`)).orderBy(desc(audiobookAccess.verifiedAt)).limit(1);
  if (!found) throw new AppError(404, 'This audiobook is not in your library.');
  return found;
}
const allowed = async (userId: string, plays = false) => requireEnabledCategory(await requireFeature(userId, plays ? 'playback' : 'book'), 'book');

export async function audiobook(userId: string, id: string): Promise<AudiobookAnswer> {
  await allowed(userId);
  const { book } = await heard(userId, id), db = getDb();
  const [files, [progress]] = await Promise.all([
    db.select().from(audiobookFiles).where(eq(audiobookFiles.audiobookId, id)).orderBy(asc(audiobookFiles.position)),
    db.select().from(audiobookProgress).where(and(eq(audiobookProgress.audiobookId, id), eq(audiobookProgress.userId, userId))),
  ]);
  let start = 0;
  return {
    id, title: book.title, authors: book.authors, year: book.year ?? undefined, art: art(book), seconds: book.seconds, workId: book.workId ?? undefined,
    at: Math.min(progress?.seconds ?? 0, book.seconds), finished: !!progress?.finishedAt,
    files: files.map(({ position, seconds }) => { const at = start; start += seconds; return { at, seconds, url: `/api/v1/audiobooks/${id}/files/${position}` }; }),
    chapters: chaptersOf(files),
  };
}
/** What there is to hear of a book: of two, the one someone was last in. */
export async function audiobookOf(userId: string, workId: string): Promise<{ audiobook?: AudiobookAnswer }> {
  await allowed(userId);
  const [found] = await getDb().select({ id: audiobooks.id }).from(audiobooks).leftJoin(audiobookProgress, and(eq(audiobookProgress.audiobookId, audiobooks.id), eq(audiobookProgress.userId, userId)))
    .where(and(eq(audiobooks.workId, workId), sql`${audiobooks.id} in (${heardBy(userId)})`)).orderBy(sql`${audiobookProgress.updatedAt} desc nulls last`, asc(audiobooks.title), asc(audiobooks.id)).limit(1);
  return { audiobook: found && await audiobook(userId, found.id) };
}

/** The cards of those that are no book Coast knows. The others are on the card of their book. */
export async function audiobookCards(userId: string, ids: string[]): Promise<MediaCardPresentation[]> {
  if (!ids.length) return [];
  const rows = await getDb().select({ book: audiobooks, finished: audiobookProgress.finishedAt }).from(audiobooks).leftJoin(audiobookProgress, and(eq(audiobookProgress.audiobookId, audiobooks.id), eq(audiobookProgress.userId, userId)))
    .where(and(inArray(audiobooks.id, ids), sql`${audiobooks.id} in (${heardBy(userId)})`));
  return rows.map(({ book, finished }) => ({ id: book.id, kind: 'book' as const, title: book.title, href: `/audiobooks/${book.id}`, poster: art(book), year: book.year, captionSubtitle: book.authors.join(', ') || undefined, available: true, watched: !!finished, listens: true }));
}

/** How many of those there are to hear, and the newest of them. */
export async function audiobooksAlone(userId: string, most: number): Promise<{ total: number; items: MediaCardPresentation[] }> {
  const mine = and(isNull(audiobooks.workId), sql`${audiobooks.id} in (${heardBy(userId)})`), db = getDb();
  const [total, newest] = await Promise.all([db.$count(audiobooks, mine), db.select({ id: audiobooks.id }).from(audiobooks).where(mine).orderBy(desc(audiobooks.createdAt), asc(audiobooks.id)).limit(most)]);
  const cards = new Map((await audiobookCards(userId, newest.map(({ id }) => id))).map((card) => [card.id, card]));
  return { total, items: newest.flatMap(({ id }) => cards.get(id) ?? []) };
}

/** Where someone is now. Hearing a book is reading it, so the book itself is begun and finished along with it. */
export async function keepPlace(userId: string, id: string, raw: unknown) {
  await allowed(userId, true);
  const { seconds } = v.parse(v.strictObject({ seconds: v.pipe(v.number(), v.finite(), v.minValue(0)) }), raw), { book } = await heard(userId, id);
  const at = Math.min(seconds, book.seconds), finished = at >= book.seconds - ENDS, now = new Date(), db = getDb();
  await db.insert(audiobookProgress).values({ userId, audiobookId: id, seconds: at, finishedAt: finished ? now : null, updatedAt: now })
    .onConflictDoUpdate({ target: [audiobookProgress.userId, audiobookProgress.audiobookId], set: { seconds: at, finishedAt: finished ? sql`coalesce(${audiobookProgress.finishedAt},excluded.finished_at)` : null, updatedAt: now } });
  if (book.workId) {
    const [read] = await db.select({ state: readingProgress.state }).from(readingProgress).where(and(eq(readingProgress.userId, userId), eq(readingProgress.workId, book.workId)));
    const state = finished ? 'completed' : 'reading';
    if (read?.state !== 'completed' && read?.state !== state) await updateReading(userId, book.workId, { state });
  }
  return { at, finished };
}

/** by hand: milliseconds an answer from Jellyfin counts, as a player asks for a file in many small pieces */
const COUNTS = 60_000;
const answers = new Map<string, number>();
/** Jellyfin itself says whether this account may hear this file now. What Coast wrote down is only where to ask. */
async function stillMay(key: string, ask: () => Promise<unknown>) {
  const now = Date.now();
  if ((answers.get(key) ?? 0) > now) return;
  for (const [old, until] of answers) if (until <= now) answers.delete(old);
  await ask();
  answers.set(key, now + COUNTS);
}
const kinds: Record<string, string> = { mp3: 'audio/mpeg', m4b: 'audio/mp4', m4a: 'audio/mp4', mp4: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', flac: 'audio/flac', wav: 'audio/wav' };

export async function streamAudiobook(userId: string, id: string, position: number, request: Request): Promise<Response> {
  await allowed(userId, true);
  const { connectionId } = await heard(userId, id);
  const [file] = await getDb().select().from(audiobookFiles).where(and(eq(audiobookFiles.audiobookId, id), eq(audiobookFiles.position, position)));
  if (!file) throw new AppError(404, 'This part of the audiobook is gone.');
  const { adapter, connection, instance } = await getJellyfin(userId, connectionId), { signal } = request;
  await stillMay([userId, connection.accountGeneration, file.externalId].join(':'), async () => {
    const policy = await adapter.downloadPolicy(connection.externalUserId!, instance.serverIdentity, signal);
    if (policy.IsDisabled !== false || policy.EnableMediaPlayback === false) throw new AppError(403, 'Jellyfin does not let this account play anything.');
    await adapter.audiobookFile(connection.externalUserId!, file.externalId, signal);
  });
  const { accessToken } = v.parse(v.object({ accessToken: v.string() }), JSON.parse(await decryptCredential(connection.credentials!)));
  const headers = new Headers({ Authorization: jellyfinAuthorization(userId, accessToken) }), range = request.headers.get('range');
  if (range && /^bytes=\d*-\d*$/.test(range)) headers.set('Range', range);
  const answer = await secureProviderFetch({ ...await instanceFetchConfig(instance), timeoutMs: 20_000 }, `/Audio/${encodeURIComponent(file.externalId)}/stream?static=true`,
    { method: request.method === 'HEAD' ? 'HEAD' : 'GET', headers, signal }, { stream: true, maxBytes: Infinity });
  if (!answer.ok) { await answer.body?.cancel(); return new Response('The audiobook could not be delivered.', { status: answer.status === 416 ? 416 : 502 }); }
  const type = answer.headers.get('content-type')?.split(';')[0]!.trim().toLowerCase() ?? '';
  if (type && !/^(?:audio\/|video\/mp4$|application\/(?:octet-stream|ogg|mp4)$)/.test(type)) { await answer.body?.cancel(); return new Response('That is no sound.', { status: 502 }); }
  const given = new Headers({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox", 'Content-Type': kinds[file.container?.split(',')[0]!.toLowerCase() ?? ''] ?? (type.startsWith('audio/') ? type : 'application/octet-stream') });
  for (const name of ['Content-Length', 'Content-Range', 'Accept-Ranges', 'Last-Modified']) { const value = answer.headers.get(name); if (value) given.set(name, value); }
  return new Response(request.method === 'HEAD' ? null : answer.body, { status: answer.status, headers: given });
}

export async function audiobookCover(userId: string, id: string, request: Request) {
  await allowed(userId);
  const { book, connectionId } = await heard(userId, id);
  if (!book.coverItem) throw new AppError(404, 'This audiobook has no cover.');
  const { connection, instance } = await getJellyfin(userId, connectionId), item = book.coverItem;
  return serverArtwork([instance.id, instance.serverIdentity ?? '', instance.baseUrl, connection.id, String(connection.accountGeneration), 'audiobook', item, String(book.updatedAt.getTime())], async (signal) => {
    const { accessToken } = v.parse(v.object({ accessToken: v.string() }), JSON.parse(await decryptCredential(connection.credentials!)));
    return secureProviderFetch(await instanceFetchConfig(instance), `/Items/${encodeURIComponent(item)}/Images/Primary/0?format=Webp&maxWidth=780&quality=85`, { headers: { Authorization: jellyfinAuthorization(userId, accessToken) }, signal }, { maxBytes: 10 * 1024 * 1024 });
  }, request.signal);
}
