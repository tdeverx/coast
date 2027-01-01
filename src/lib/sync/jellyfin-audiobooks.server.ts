// Audiobooks from a Jellyfin server: its files become books, whoever may hear them is written down, and each looks for the book it is.
import { and, asc, eq, inArray, isNull, lt, notInArray, or, sql } from 'drizzle-orm';
import { gather, type Gathered, type SoundFile } from '#lib/audiobooks/model.js';
import { findBook } from '#lib/audiobooks/link.server.js';
import { getDb } from '#lib/server/db/index.js';
import { audiobookAccess, audiobookFiles, audiobooks } from '#lib/server/db/schema.js';
import { classifyFailure, diagnosticErrorCode, logDiagnostic } from '#lib/server/diagnostics/index.js';
import { JobYield } from '#lib/server/queue/execution.js';

type Context = Awaited<ReturnType<typeof import('#lib/providers/jellyfin/connection.server.js').getJellyfin>>;
type Tx = Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0];
/** by hand: books that look for their other half in one go, so a large library takes a few rounds and not one long one */
const LOOKS = 25;
/** by hand: days before one that found nothing looks again */
const AGAIN = 30;
const keyOf = (book: Gathered) => new Bun.CryptoHasher('sha256').update(book.key).digest('hex');

const failed = (cause: unknown, provider: 'jellyfin' | 'openlibrary') => logDiagnostic('warn', 'application.failed', { operation: 'library', stage: provider === 'jellyfin' ? 'reading-access' : 'openlibrary-metadata', provider, failure: classifyFailure(cause), errorCode: diagnosticErrorCode(cause), count: 1 });

const valuesOf = (book: Gathered) => ({ title: book.title, authors: book.authors, year: book.year ?? null, seconds: book.seconds, identifier: book.identifier ?? null, coverItem: book.cover ?? null });
const filesOf = (book: Gathered) => book.files.map((file, position) => ({ position, externalId: file.id, title: file.title, container: file.container ?? null, seconds: file.seconds, chapters: file.chapters }));
/** What is said of a book and its files, in one line to compare by. */
const says = (...[book, files]: [ReturnType<typeof valuesOf>, ReturnType<typeof filesOf>]) => JSON.stringify([book.title, book.authors, book.year, book.seconds, book.identifier, book.coverItem,
  files.map(file => [file.position, file.externalId, file.title, file.container, file.seconds, file.chapters.map((one) => [one.at, one.title])])]);
/** The books as they were filed. Most stay as they are, and those are not written again. */
async function filed(instanceId: string) {
  const db = getDb(), books = await db.select().from(audiobooks).where(eq(audiobooks.instanceId, instanceId)), files = Map.groupBy(books.length
    ? await db.select().from(audiobookFiles).where(inArray(audiobookFiles.audiobookId, books.map(({ id }) => id))).orderBy(audiobookFiles.audiobookId, audiobookFiles.position) : [], ({ audiobookId }) => audiobookId);
  return new Map(books.map(book => [book.key, { id: book.id, says: says(book, files.get(book.id) ?? []) }]));
}
const allow = (tx: Tx, connection: Context['connection'], ids: string[]) => tx.insert(audiobookAccess).values(ids.map(audiobookId => ({ connectionId: connection.id, audiobookId, userId: connection.userId })))
  .onConflictDoUpdate({ target: [audiobookAccess.connectionId, audiobookAccess.audiobookId], set: { verifiedAt: new Date() } });

/** A library is more than its audiobooks: when they can't be read now, the rest still is, and what was known of them stays. */
export async function audiobooksOf(...asked: Parameters<typeof importAudiobooks>) {
  try { return await importAudiobooks(...asked); }
  catch (cause) { if (cause instanceof JobYield) throw cause; await failed(cause, 'jellyfin'); return 0; }
}
/** `access`: what is listed is what this account may hear, and nothing else. Without it only the books themselves are kept. */
export async function importAudiobooks({ adapter, connection, instance }: Context, { access, fence }: {
  access: boolean;
  /** Fails when the account changed meanwhile. */
  fence: (tx?: Tx) => Promise<unknown>;
}) {
  const files: SoundFile[] = [];
  /** The list changed while it was read, so what is not on it may well be there. */
  let total: number | undefined, moved = false;
  for (let offset: number | null = 0; offset !== null;) {
    await fence();
    const page = await adapter.audiobookPage(connection.externalUserId!, offset);
    moved ||= total !== undefined && total !== page.total;
    total = page.total;
    files.push(...page.items);
    offset = page.nextOffset;
  }
  const books = gather(files), db = getDb(), known = await filed(instance.id), same = books.flatMap(book => known.get(keyOf(book))?.says === says(valuesOf(book), filesOf(book)) ? [known.get(keyOf(book))!.id] : []), seen = [...same];
  if (access && same.length) await db.transaction(async (tx) => {
    await fence(tx);
    await allow(tx, connection, same);
  });
  for (const book of books) if (!same.includes(known.get(keyOf(book))?.id ?? '')) await db.transaction(async (tx) => {
    await fence(tx);
    const values = valuesOf(book);
    const [saved] = await tx.insert(audiobooks).values({ ...values, instanceId: instance.id, key: keyOf(book) }).onConflictDoUpdate({
      target: [audiobooks.instanceId, audiobooks.key],
      // Told better what it is, it looks for its book again.
      set: { ...values, updatedAt: new Date(), lookedAt: sql`case when (${audiobooks.title},${audiobooks.authors},${audiobooks.identifier}) is distinct from (excluded.title,excluded.authors,excluded.identifier) then null else ${audiobooks.lookedAt} end` },
    }).returning({ id: audiobooks.id });
    const id = saved!.id;
    seen.push(id);
    const rows = filesOf(book).map(file => ({ audiobookId: id, ...file }));
    await tx.insert(audiobookFiles).values(rows).onConflictDoUpdate({ target: [audiobookFiles.audiobookId, audiobookFiles.position], set: { externalId: sql`excluded.external_id`, title: sql`excluded.title`, container: sql`excluded.container`, seconds: sql`excluded.seconds`, chapters: sql`excluded.chapters` } });
    await tx.delete(audiobookFiles).where(and(eq(audiobookFiles.audiobookId, id), sql`${audiobookFiles.position}>=${rows.length}`));
    if (access) await allow(tx, connection, [id]);
  });
  // All of them were listed, so what was not is no longer there for this account.
  if (access && !moved) await db.transaction(async (tx) => {
    await fence(tx);
    await tx.delete(audiobookAccess).where(and(eq(audiobookAccess.connectionId, connection.id), seen.length ? notInArray(audiobookAccess.audiobookId, seen) : undefined));
  });
  await lookForBooks(seen, fence);
  return books.length;
}

/** What has no book yet looks for one. A source that does not answer ends it for now, and the next round goes on. */
async function lookForBooks(ids: string[], fence: () => Promise<unknown>) {
  if (!ids.length) return;
  const db = getDb();
  const waiting = await db.select().from(audiobooks).where(and(inArray(audiobooks.id, ids), isNull(audiobooks.workId), eq(audiobooks.byHand, false),
    or(isNull(audiobooks.lookedAt), lt(audiobooks.lookedAt, new Date(Date.now() - AGAIN * 86_400_000))))).orderBy(sql`${audiobooks.lookedAt} nulls first`, asc(audiobooks.id)).limit(LOOKS);
  for (const book of waiting) {
    await fence();
    try {
      const workId = await findBook(book);
      await db.update(audiobooks).set({ workId, lookedAt: new Date() }).where(and(eq(audiobooks.id, book.id), eq(audiobooks.byHand, false)));
    } catch (cause) {
      if (cause instanceof JobYield) throw cause;
      await failed(cause, 'openlibrary');
      return;
    }
  }
}
