import * as v from 'valibot';
import { and, desc, eq, sql } from 'drizzle-orm';
import { getDb } from '#lib/server/db/index.js';
import { providerConnections, syncCheckpoints } from '#lib/server/db/schema.js';
import { decryptCredential } from '#lib/server/security/credentials.js';
import { ProviderHttpError, secureProviderFetch } from '#lib/server/security/provider-fetch.js';
import { JobYield } from '#lib/server/queue/execution.js';
import { instanceFetchConfig } from '#lib/providers/instances.server.js';
import { jellyfinAuthorization } from '#lib/providers/jellyfin/adapter.server.js';
import type { JellyfinBook } from '#lib/providers/jellyfin/reading.server.js';
import { readingWorkForEdition } from '#lib/providers/reading.server.js';
import { epubIsbns, type EpubReader } from '#lib/reading/epub-isbn.server.js';
import type { ReadingIdentity } from '#lib/reading/model.js';

type Context = Awaited<ReturnType<typeof import('#lib/providers/jellyfin/connection.server.js').getJellyfin>>;
const rememberedSchema = v.pipe(v.string(), v.parseJson(), v.object({
  version: v.string(),
  isbns: v.array(v.string()),
  unmatched: v.optional(v.boolean()),
}));
type Remembered = v.InferOutput<typeof rememberedSchema>;
// Open Library gains books over time, so an unknown ISBN is worth another question later.
const unmatchedRetryMs = 30 * 24 * 60 * 60_000;
const errorBodyLimit = 64 * 1024;
const checkpointKind = (book: JellyfinBook) => `reading-isbn:${book.Id}`;

/** This one file could not be read now. Other files may still be fine. */
class EpubUnreadable extends Error {}

/** One work for the ISBNs inside a file. ISBNs that lead to different works name none. */
export async function isbnReference(isbns: string[]): Promise<ReadingIdentity | null> {
  const found = new Set<string>();
  for (const isbn of isbns) {
    const externalId = await readingWorkForEdition(isbn);
    if (externalId) found.add(externalId);
  }
  const [externalId] = found;
  return found.size === 1 ? { provider: 'openlibrary', externalId } : null;
}

/** ISBNs inside EPUB files, read once per file version and shared by the server's accounts.
 * Create one per import: it holds this account's download permission. */
export function embeddedIsbns({ adapter, connection, instance }: Context) {
  let stopped = false;
  let access: Promise<{ allowed: boolean; token: string }> | undefined;

  async function downloadAccess() {
    const allowed = await adapter.downloadAllowed(connection.externalUserId!, instance.serverIdentity);
    if (!allowed) return { allowed, token: '' };
    const credentials: unknown = JSON.parse(await decryptCredential(connection.credentials!));
    return { allowed, token: v.parse(v.object({ accessToken: v.string() }), credentials).accessToken };
  }

  function epubReader(book: JellyfinBook, token: string): EpubReader {
    let size: number | undefined;
    async function fetchRange(range: string, length: number) {
      const response = await secureProviderFetch(
        await instanceFetchConfig(instance),
        `/Items/${encodeURIComponent(book.Id)}/Download`,
        { headers: { Authorization: jellyfinAuthorization(connection.userId, token), Range: `bytes=${range}` } },
        { maxBytes: Math.max(length, errorBodyLimit) }
      );
      if ([401, 403, 429].includes(response.status)) throw new ProviderHttpError(response.status);
      if (!response.ok) throw new EpubUnreadable();
      if (response.status !== 206) throw new Error('Jellyfin did not return the requested part of a file.');
      const bytes = new Uint8Array(await response.arrayBuffer());
      const match = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('content-range') ?? '');
      if (!match) throw new EpubUnreadable();
      const [start, end, total] = match.slice(1).map(Number);
      if (bytes.length > length || end - start + 1 !== bytes.length || size !== undefined && total !== size)
        throw new EpubUnreadable();
      size = total;
      return { bytes, start, size };
    }
    return {
      tail: length => fetchRange(`-${length}`, length),
      async range(start, length) {
        const slice = await fetchRange(`${start}-${start + length - 1}`, length);
        if (slice.start !== start || slice.bytes.length !== length) throw new EpubUnreadable();
        return slice.bytes;
      },
    };
  }

  async function remember(book: JellyfinBook, value: Remembered) {
    // Select the account row, so one removed during the read leaves nothing behind.
    await getDb().execute(sql`insert into sync_checkpoints(connection_id,kind,cursor,updated_at)
      select id,${checkpointKind(book)},${JSON.stringify(value)},now() from provider_connections
      where id=${connection.id} and account_generation=${connection.accountGeneration}
      on conflict(connection_id,kind) do update set cursor=excluded.cursor,updated_at=excluded.updated_at`);
  }

  async function remembered(book: JellyfinBook, version: string) {
    const rows = await getDb().select({ cursor: syncCheckpoints.cursor, updatedAt: syncCheckpoints.updatedAt })
      .from(syncCheckpoints)
      .innerJoin(providerConnections, eq(providerConnections.id, syncCheckpoints.connectionId))
      .where(and(eq(providerConnections.instanceId, instance.id), eq(syncCheckpoints.kind, checkpointKind(book))))
      .orderBy(desc(syncCheckpoints.updatedAt));
    for (const row of rows) {
      const value = v.safeParse(rememberedSchema, row.cursor);
      if (value.success && value.output.version === version) return { ...value.output, updatedAt: row.updatedAt };
    }
    return null;
  }

  return {
    /** The ISBNs worth looking up now. Empty when there are none or the file cannot be read. */
    async find(book: JellyfinBook, version: string): Promise<string[]> {
      const known = await remembered(book, version);
      if (known) {
        const waiting = known.unmatched && Date.now() - known.updatedAt.getTime() < unmatchedRetryMs;
        return waiting ? [] : known.isbns;
      }
      if (stopped) return [];
      let isbns: string[];
      try {
        access ??= downloadAccess();
        const { allowed, token } = await access;
        if (!allowed) {
          stopped = true;
          return [];
        }
        isbns = await epubIsbns(epubReader(book, token));
      } catch (cause) {
        if (cause instanceof JobYield) throw cause;
        // Without an answer nothing is remembered, and the next sync tries again.
        // An unreachable server is not asked again for every other book.
        if (!(cause instanceof EpubUnreadable)) stopped = true;
        return [];
      }
      await remember(book, { version, isbns });
      return isbns;
    },
    /** Open Library knows no single work for these ISBNs, so later syncs can wait before asking again. */
    async unmatched(book: JellyfinBook, version: string, isbns: string[]) {
      await remember(book, { version, isbns, unmatched: true });
    },
  };
}
