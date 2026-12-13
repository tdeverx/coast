import { and, eq, sql } from 'drizzle-orm';
import { CatalogueIdentityConflict } from '#lib/catalogue/service.server.js';
import { createTraktResolver } from '#lib/catalogue/trakt-identity.server.js';
import type { TraktRecord } from '#lib/providers/trakt/adapter.server.js';
import { getDb } from '#lib/server/db/index.js';
import { providerConnections, traktCatalogueIssues as issues } from '#lib/server/db/schema.js';
import { ProviderHttpError } from '#lib/server/security/provider-fetch.js';
import { traktEntry } from './trakt-identity.server';
import { jobExecution } from '#lib/server/queue/execution.js';
import {tagDiagnosticStage} from '#lib/server/queue/index.js';

/** Keep catalogue issues shared across imports without retaining account or list data. */
export type TraktImportMatcher = {
  (record: TraktRecord): Promise<Awaited<ReturnType<ReturnType<typeof createTraktResolver>>> | undefined>;
  prepare?: (records: readonly TraktRecord[], parallel?: number) => Promise<void>;
  fork?: () => TraktImportMatcher;
};

function issueDetails(record: TraktRecord, {kind,item}: NonNullable<ReturnType<typeof traktEntry>>) {
  const seasonNumber = record.episode?.season ?? record.season?.number ?? null;
  const episodeNumber = record.episode?.number ?? null;
  const title = item.title || (episodeNumber !== null ? `Episode ${episodeNumber}` : `Season ${seasonNumber}`);
  const parent = kind === 'season' || kind === 'episode' ? record.show : null;
  const showTitle = parent?.title ?? null;
  const providerIds: Record<string, string> = {};
  // A different parent must invalidate the scheduled episode miss even when
  // its label and TMDB hint are unchanged. Never include the play ID.
  if (kind === 'episode' && parent) providerIds['Show trakt'] = String(parent.ids.trakt);
  for (const provider of ['tmdb', 'imdb', 'tvdb'] as const) {
    if (item.ids[provider] != null) providerIds[provider] = String(item.ids[provider]);
    if (parent?.ids[provider] != null) providerIds[`Show ${provider}`] = String(parent.ids[provider]);
  }
  return {seasonNumber,episodeNumber,title,showTitle,providerIds};
}

export function createTraktImportMatcher(userId: string, connectionId: string): TraktImportMatcher {
  const db = getDb();
  const loadIssues = async () => {
    const rows = await db.select({instanceId:providerConnections.instanceId,kind:issues.kind,externalId:issues.externalId})
      .from(providerConnections).leftJoin(issues,eq(issues.instanceId,providerConnections.instanceId))
      .where(and(eq(providerConnections.id, connectionId), eq(providerConnections.userId, userId)));
    if (!rows.length) throw new Error('The Trakt connection changed during import.');
    const known = new Set(rows.flatMap(row => row.kind ? [`${row.kind}:${row.externalId}`] : []));
    return {instanceId:rows[0].instanceId,known};
  };
  let review: ReturnType<typeof loadIssues> | undefined;
  // A scheduled watch change should not retry every recent episode gap.
  // Leave the issue unmatched (so it still blocks absence cleanup). Recheck
  // manual imports, changed identities and newly available bindings immediately.
  async function loadGaps() {
    const {instanceId} = await (review ??= loadIssues());
    const rows = await db.select().from(issues).where(and(eq(issues.instanceId,instanceId),
      eq(issues.kind,'episode'),sql`${issues.updatedAt} > now() - interval '1 hour'
        and ${issues.reason} in ('no-verified-match','missing-tmdb-item')
        and ${issues.providerIds} ? 'Show tmdb'
        and (${issues.providerIds} ? 'tmdb' or not exists (
          select 1 from external_ids parent join episodes e on e.show_id=parent.media_id
          where parent.media_kind='show' and parent.provider='tmdb'
            and parent.external_id=${issues.providerIds}->>'Show tmdb'
            and e.season_number=${issues.seasonNumber} and e.episode_number=${issues.episodeNumber}))
        and not exists (select 1 from external_ids x where x.media_kind='episode'
          and (x.provider,x.external_id) in (('trakt',${issues.externalId}),
            ('tmdb',${issues.providerIds}->>'tmdb'),('imdb',${issues.providerIds}->>'imdb'),
            ('tvdb',${issues.providerIds}->>'tvdb')))`));
    return new Map(rows.map(row => [row.externalId,row]));
  }
  let gaps: ReturnType<typeof loadGaps> | undefined;
  async function recentGap(record: TraktRecord) {
    if (!record.episode || !record.show || record.movie || jobExecution.getStore()?.purpose !== 'scheduled') return false;
    const pending = await (gaps ??= loadGaps());
    const key = String(record.episode.ids.trakt);
    const issue = pending.get(key);
    if (!issue) return false;
    const data = issueDetails(record,{kind:'episode',item:record.episode});
    if (data.seasonNumber === issue.seasonNumber && data.episodeNumber === issue.episodeNumber &&
        data.title === issue.title && data.showTitle === issue.showTitle &&
        Object.keys(data.providerIds).length === Object.keys(issue.providerIds).length &&
        Object.entries(data.providerIds).every(([name,value])=>issue.providerIds[name] === value)) return true;
    pending.delete(key);
    return false;
  }
  const match = async (resolveTrakt: ReturnType<typeof createTraktResolver>, record: TraktRecord) => {
    const entry = traktEntry(record);
    if (!entry) return undefined;
    if (record.episode && await recentGap(record)) return null;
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

    const {seasonNumber,episodeNumber,title,showTitle,providerIds} = issueDetails(record,entry);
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
  // Each concurrent slice owns its temporary guides and prepared records.
  // Issue handling is shared and still runs in source order.
  function fork(): TraktImportMatcher {
    const resolveTrakt = createTraktResolver();
    return Object.assign((record: TraktRecord) => match(resolveTrakt, record), {
      fork,
      async prepare(records: readonly TraktRecord[], parallel = 1) {
        if (jobExecution.getStore()?.purpose === 'scheduled') {
          const skipped = await Promise.all(records.map(recentGap));
          records = records.filter((_,i)=>!skipped[i]);
          if (!records.length) return;
        }
        try { await resolveTrakt.prepare(records, parallel); }
        catch (error) {
          if (error instanceof ProviderHttpError) tagDiagnosticStage(error, 'tmdb-metadata');
          throw error;
        }
      }
    });
  }
  return fork();
}
