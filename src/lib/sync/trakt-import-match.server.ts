import { and, eq, sql } from 'drizzle-orm';
import { CatalogueIdentityConflict } from '#lib/catalogue/service.server.js';
import { resolveTrakt } from '#lib/catalogue/trakt-identity.server.js';
import type { TraktRecord } from '#lib/providers/trakt/adapter.server.js';
import { getDb } from '#lib/server/db/index.js';
import { providerConnections, traktCatalogueIssues as issues } from '#lib/server/db/schema.js';
import { ProviderHttpError } from '#lib/server/security/provider-fetch.js';
import { traktEntry } from './trakt-identity.server';
import {tagDiagnosticStage} from '#lib/server/queue/index.js';

/** Keep catalogue issues shared across imports without retaining account or list data. */
export function createTraktImportMatcher(userId: string, connectionId: string) {
  const db = getDb();
  const loadIssues = async () => {
    const [connection] = await db.select({ instanceId: providerConnections.instanceId }).from(providerConnections)
      .where(and(eq(providerConnections.id, connectionId), eq(providerConnections.userId, userId)));
    if (!connection) throw new Error('The Trakt connection changed during import.');
    const rows = await db.select({ kind: issues.kind, externalId: issues.externalId }).from(issues)
      .where(eq(issues.instanceId, connection.instanceId));
    return { instanceId: connection.instanceId, known: new Set(rows.map(row => `${row.kind}:${row.externalId}`)) };
  };
  let review: ReturnType<typeof loadIssues> | undefined;
  return async (record: TraktRecord) => {
    const entry = traktEntry(record);
    if (!entry) return undefined;
    const { kind, item } = entry;
    const externalId = String(item.ids.trakt);
    const reviewKey = `${kind}:${externalId}`;
    let reason = 'no-verified-match';
    const matched = await resolveTrakt(record).catch(error => {
      if (error instanceof CatalogueIdentityConflict) reason = 'conflicting-ids';
      else if (error instanceof ProviderHttpError && [404, 410].includes(error.status)) reason = 'missing-tmdb-item';
      else {
        // Identity resolution reads TMDB metadata. A failed lookup must not tell
        // the member to reconnect their successfully authenticated Trakt account.
        if(error instanceof ProviderHttpError)tagDiagnosticStage(error,'tmdb-metadata');
        throw error;
      }
      return null;
    });
    const { instanceId, known } = await (review ??= loadIssues());
    if (matched) {
      if (known.has(reviewKey)) {
        await db.delete(issues).where(and(eq(issues.instanceId, instanceId), eq(issues.kind, kind), eq(issues.externalId, externalId)));
        known.delete(reviewKey);
      }
      return matched;
    }

    const seasonNumber = record.episode?.season ?? record.season?.number ?? null;
    const episodeNumber = record.episode?.number ?? null;
    const title = item.title || (episodeNumber !== null ? `Episode ${episodeNumber}` : `Season ${seasonNumber}`);
    const showTitle = kind === 'season' || kind === 'episode' ? record.show?.title ?? null : null;
    const providerIds: Record<string, string> = {};
    for (const provider of ['tmdb', 'imdb', 'tvdb'] as const) {
      if (item.ids[provider] != null) providerIds[provider] = String(item.ids[provider]);
      if (showTitle && record.show?.ids[provider] != null) providerIds[`Show ${provider}`] = String(record.show.ids[provider]);
    }
    const values = { instanceId, kind, externalId, title, showTitle, seasonNumber, episodeNumber, providerIds, reason };
    await db.insert(issues).values(values).onConflictDoUpdate({
      target: [issues.instanceId, issues.kind, issues.externalId],
      set: { ...values, updatedAt: new Date() },
      setWhere: sql`(${issues.title},${issues.showTitle},${issues.seasonNumber},${issues.episodeNumber},${issues.providerIds},${issues.reason})
        is distinct from (excluded.title,excluded.show_title,excluded.season_number,excluded.episode_number,excluded.provider_ids,excluded.reason)`,
    });
    known.add(reviewKey);
    return null;
  };
}

export type TraktImportMatcher = ReturnType<typeof createTraktImportMatcher>;
