// Which book an audiobook is, so both have one page. What a server says it is comes first, then the same title by the same writer. Never a guess: more than one answer is none.
import { and, eq, sql } from 'drizzle-orm';
import * as v from 'valibot';
import { importReading } from '#lib/catalogue/reading.server.js';
import { readingFileReference } from '#lib/catalogue/reading-files.server.js';
import { readingProviderDetails, searchReading } from '#lib/providers/reading.server.js';
import { openLibraryIdSchema } from '#lib/reading/model.js';
import { getDb } from '#lib/server/db/index.js';
import { audiobooks, readingWorks, workIdentifiers } from '#lib/server/db/schema.js';
import { AppError } from '#lib/server/security/errors.js';
import { sameBook } from './model';

type Asked = { title: string; authors: string[]; identifier: string | null };
const surname = (name: string) => name.trim().split(/\s+/).at(-1) ?? name;
const asking = ({ title, authors }: Pick<Asked, 'title' | 'authors'>) => [title.replace(/[([].*?[)\]]/g, ' ').trim() || title, authors[0] ? surname(authors[0]) : ''].join(' ').trim().slice(0, 250);

/** The book with this Open Library id, and it comes into Coast when it was not there yet. */
async function bookBy(externalId: string): Promise<string | null> {
  const [known] = await getDb().select({ id: readingWorks.id }).from(workIdentifiers).innerJoin(readingWorks, eq(readingWorks.id, workIdentifiers.workId))
    .where(and(eq(workIdentifiers.provider, 'openlibrary'), eq(workIdentifiers.externalId, externalId), eq(readingWorks.kind, 'book')));
  if (known) return known.id;
  const found = await readingProviderDetails('book', externalId);
  return found.kind === 'book' ? (await importReading(found)).id : null;
}

export async function findBook(asked: Asked): Promise<string | null> {
  if (asked.identifier) {
    const provider = /^\/?(?:https?:|works|books|OL)/i.test(asked.identifier) ? 'OpenLibrary' : 'ISBN';
    const reference = await readingFileReference({ Id: '', Type: 'Book', ProviderIds: { [provider]: asked.identifier } });
    const book = reference?.provider === 'openlibrary' ? await bookBy(reference.externalId) : null;
    if (book) return book;
  }
  if (!asked.authors.length) return null;
  // What someone already has goes before what there is in the world. The whole title decides, the database only narrows it down.
  const near = await getDb().select({ id: readingWorks.id, title: readingWorks.title, authors: readingWorks.authors }).from(readingWorks)
    .where(and(eq(readingWorks.kind, 'book'), sql`exists(select 1 from unnest(${readingWorks.authors}) a where a ilike any(array[${sql.join(asked.authors.map((name) => sql`${`%${surname(name).replace(/[\\%_]/g, '\\$&')}%`}`), sql`,`)}]::text[]))`)).limit(2000);
  const here = near.filter((one) => sameBook(asked, one));
  if (here.length) return here.length === 1 ? here[0]!.id : null;
  const { items } = await searchReading('book', asking(asked));
  const same = items.filter((one) => one.provider === 'openlibrary' && one.kind === 'book' && sameBook(asked, one));
  return same.length === 1 ? bookBy(same[0]!.externalId) : null;
}

export type BookChoice = { externalId: string; title: string; by: string; year?: number; art?: string };
/** The books it could be, for someone who knows. Without words of their own, by its title and writer. */
export async function booksLike(id: string, words = ''): Promise<BookChoice[]> {
  const [asked] = await getDb().select().from(audiobooks).where(eq(audiobooks.id, id));
  if (!asked) throw new AppError(404, 'This audiobook was not found.');
  const { items } = await searchReading('book', words.trim().slice(0, 250) || asking(asked));
  return items.filter(({ provider, kind }) => provider === 'openlibrary' && kind === 'book').slice(0, 8) // by hand: as many as fit on a page without a search of their own
    .map(({ externalId, title, authors, publishedYear, coverUrl }) => ({ externalId, title, by: authors.join(', '), year: publishedYear, art: coverUrl }));
}
/** Someone says which book it is, or that it is none of them. Coast leaves it at that. */
export async function chooseBook(id: string, raw: unknown) {
  const { externalId } = v.parse(v.strictObject({ externalId: v.nullable(openLibraryIdSchema) }), raw), workId = externalId && await bookBy(externalId);
  if (externalId && !workId) throw new AppError(409, 'Open Library has this as something else than a book.');
  const [saved] = await getDb().update(audiobooks).set({ workId, byHand: true, updatedAt: new Date() }).where(eq(audiobooks.id, id)).returning({ workId: audiobooks.workId });
  if (!saved) throw new AppError(404, 'This audiobook was not found.');
  return saved;
}
