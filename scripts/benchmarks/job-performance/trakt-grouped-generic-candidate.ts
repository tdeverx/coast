/** Isolated generic-catalogue research. Never edits the production checkout. */
import { createHash } from 'node:crypto';
import { realpathSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join, sep } from 'node:path';
const frozen = {
  'trakt-identity.server.ts': 'f03d5dbc95f2871d76141e6689fb82febe3c6a76d9ef447463fc92e4445211de',
  'tmdb-match.server.ts': 'd8821ef39e5cdf4bff945ff20a73951e00cc98bd8073d321ed442b152f8b4eec',
};
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
function replace(source: string, before: string, after: string) {
  if (source.split(before).length !== 2) throw new Error('Generic research source shape changed; review the frozen transform.');
  return source.replace(before, after);
}
export const aliasBinderSource = `
/** Research only: TMDB remains the generic snapshot authority. */
export async function groupedBindTraktAliasOnly(record: TraktRecord, saved: typeof media.$inferSelect,
  parent?: { showId: string; tmdbId: string; seasonNumber: number }) {
  const entry = traktEntry(record);
  if (!entry || !Number.isSafeInteger(entry.item.ids.trakt) || entry.item.ids.trakt <= 0 || saved.kind !== entry.kind)
    throw new CatalogueIdentityConflict();
  const kind = entry.kind, traktId = String(entry.item.ids.trakt);
  if ((kind === 'episode' || kind === 'season') && !parent) throw new CatalogueIdentityConflict();
  const canonical = await getDb().select({ id: externalIds.externalId }).from(externalIds).where(and(
    eq(externalIds.mediaId, saved.id), eq(externalIds.provider, 'tmdb'), eq(externalIds.mediaKind, kind)));
  if (canonical.length !== 1) throw new CatalogueIdentityConflict();
  const tmdbId = canonical[0].id;
  if (kind !== 'season' && (!/^[1-9][0-9]*$/.test(tmdbId) || (entry.item.ids.tmdb && String(entry.item.ids.tmdb) !== tmdbId)))
    throw new CatalogueIdentityConflict();
  if (kind === 'season' && tmdbId !== parent!.tmdbId+':season:'+parent!.seasonNumber) throw new CatalogueIdentityConflict();
  return getDb().transaction(async tx => {
    const keys = [
      'tmdb:'+kind+':'+tmdbId, 'trakt:'+kind+':'+traktId,
    ].sort();
    await tx.execute(sql\`select pg_advisory_xact_lock(hashtextextended(lock_keys.value,0))
      from unnest(array[\${sql.join(keys.map(key=>sql\`\${key}\`),sql\`,\`)}]::text[])
        with ordinality lock_keys(value,ordinal) order by lock_keys.ordinal\`);
    if (parent) await tx.execute(sql\`select pg_advisory_xact_lock(hashtextextended(\${'show:'+parent.showId},0))\`);
    await tx.execute(sql\`select pg_advisory_xact_lock(hashtextextended(\${'metadata:'+saved.id},0))\`);
    const [current] = await tx.select({ saved: media }).from(media)
      .innerJoin(externalIds, and(eq(externalIds.mediaId,media.id),eq(externalIds.provider,'tmdb'),
        eq(externalIds.mediaKind,kind),eq(externalIds.externalId,tmdbId)))
      .innerJoin(metadataSnapshots,and(eq(metadataSnapshots.mediaId,media.id),eq(metadataSnapshots.provider,'tmdb'),
        sql\`\${metadataSnapshots.raw}->>'externalId'=\${tmdbId}\`))
      .where(and(eq(media.id,saved.id),eq(media.kind,kind),eq(media.catalogueExcluded,false),
        sql\`not exists(select 1 from external_ids other where other.media_id=\${media.id} and other.provider='tmdb'
          and other.media_kind=\${kind} and other.external_id<>\${tmdbId})\`,
        kind === 'show' ? sql\`not \${isAnthologyRoot(media.id)}\` : undefined,
        parent ? sql\`exists(select 1 from media p join external_ids source on source.media_id=p.id
          where p.id=\${parent.showId} and not p.catalogue_excluded and source.provider='tmdb'
            and source.media_kind='show' and source.external_id=\${parent.tmdbId})
          and not exists(select 1 from external_ids other where other.media_id=\${parent.showId}
            and other.provider='tmdb' and other.media_kind='show' and other.external_id<>\${parent.tmdbId})
          and not exists(select 1 from seasons story join external_ids source on source.media_id=story.media_id
            where story.show_id=\${parent.showId} and source.provider='tmdb:anthology')\` : undefined,
        kind === 'season' && parent ? sql\`exists(select 1 from seasons s where s.media_id=\${media.id}
          and s.show_id=\${parent.showId} and s.season_number=\${parent.seasonNumber})\` : undefined,
        kind === 'episode' && parent ? sql\`exists(select 1 from episodes e join media s on s.id=e.season_id
          join seasons season on season.media_id=s.id and season.show_id=e.show_id
          where e.media_id=\${media.id} and e.show_id=\${parent.showId} and e.season_number=\${parent.seasonNumber}
            and e.episode_number=\${record.episode!.number} and not s.catalogue_excluded)\` : undefined)).limit(1);
    if (!current) throw new CatalogueIdentityConflict();
    const [owner] = await tx.select({ id: externalIds.mediaId }).from(externalIds).where(and(
      eq(externalIds.provider,'trakt'),eq(externalIds.mediaKind,kind),eq(externalIds.externalId,traktId)));
    if (owner) {
      if (owner.id !== current.saved.id) throw new CatalogueIdentityConflict();
      return current.saved;
    }
    const [inserted] = await tx.insert(externalIds).values({mediaId:current.saved.id,provider:'trakt',mediaKind:kind,externalId:traktId})
      .onConflictDoNothing().returning({id:externalIds.mediaId});
    if (!inserted) {
      const [raced] = await tx.select({id:externalIds.mediaId}).from(externalIds).where(and(
        eq(externalIds.provider,'trakt'),eq(externalIds.mediaKind,kind),eq(externalIds.externalId,traktId)));
      if (raced?.id !== current.saved.id) throw new CatalogueIdentityConflict();
    }
    return current.saved;
  });
}
`;
export const seasonPublisherSource = `
/** Research only. Cache successful publication, never canonical ownership. */
export function groupedSeasonPublisher() {
  const published = new WeakMap<Metadata, Map<string, Promise<typeof media.$inferSelect>>>();
  return async (remote: Metadata, canonical: Metadata, parent: Parent) => {
    const key = JSON.stringify([parent.showId,parent.tmdbId,parent.seasonNumber,remote.externalId]);
    const entries = published.get(remote) ?? new Map<string,Promise<typeof media.$inferSelect>>();
    published.set(remote,entries);
    const prove = async (saved: typeof media.$inferSelect) => {
      const [current] = await getDb().select({saved:media}).from(seasons).innerJoin(media,eq(media.id,seasons.mediaId))
        .innerJoin(externalIds,and(eq(externalIds.mediaId,media.id),eq(externalIds.provider,'tmdb'),
          eq(externalIds.mediaKind,'season'),eq(externalIds.externalId,canonical.externalId)))
        .innerJoin(metadataSnapshots,and(eq(metadataSnapshots.mediaId,media.id),eq(metadataSnapshots.provider,'tmdb'),
          sql\`\${metadataSnapshots.raw}->>'externalId'=\${canonical.externalId}\`))
        .where(and(eq(media.id,saved.id),eq(media.kind,'season'),eq(media.catalogueExcluded,false),eq(seasons.showId,parent.showId),
          eq(seasons.seasonNumber,parent.seasonNumber),
          sql\`exists(select 1 from media p join external_ids source on source.media_id=p.id
            where p.id=\${parent.showId} and not p.catalogue_excluded and source.provider='tmdb'
              and source.media_kind='show' and source.external_id=\${parent.tmdbId})\`,
          sql\`not exists(select 1 from external_ids other where other.media_id=\${parent.showId}
            and other.provider='tmdb' and other.media_kind='show' and other.external_id<>\${parent.tmdbId})\`,
          sql\`not exists(select 1 from external_ids other where other.media_id=\${media.id}
            and other.provider='tmdb' and other.media_kind='season' and other.external_id<>\${canonical.externalId})
            and not exists(select 1 from seasons story join external_ids source on source.media_id=story.media_id
              where story.show_id=\${parent.showId} and source.provider='tmdb:anthology')\`)).limit(1);
      return current?.saved;
    };
    const existing = entries.get(key);
    if (existing) {
      const fresh = await prove(await existing);
      if (fresh) return fresh;
      entries.delete(key); // Moved/deleted/excluded targets take ordinary publication again.
    }
    const pending = ingestMetadata(canonical,{showId:parent.showId});
    entries.set(key,pending);
    try {
      const saved = await pending;
      const fresh = await prove(saved);
      if (!fresh) { entries.delete(key); throw new CatalogueIdentityConflict(); }
      return fresh;
    } catch(error) { if(entries.get(key)===pending)entries.delete(key); throw error; }
  };
}
`;
export function applyGroupedGenericTransform(snapshotDir: string) {
  const directory = realpathSync(resolve(snapshotDir));
  if (!directory.startsWith('/private/tmp/')) throw new Error('Generic research requires an isolated /private/tmp snapshot.');
  const files = Object.keys(frozen) as (keyof typeof frozen)[];
  const paths = files.map(file => {
    const path = realpathSync(join(directory,'src/lib/catalogue',file));
    if (!path.startsWith(directory+sep)) throw new Error('Generic research files must not symlink outside their snapshot.');
    return path;
  });
  const input = paths.map(path => readFileSync(path,'utf8'));
  input.forEach((source,index) => { if(hash(source)!==frozen[files[index]])throw new Error('Frozen generic source hash changed: '+files[index]); });
  let identity = input[0], matcher = input[1];
  identity = replace(identity, `      await getDb()
        .insert(externalIds)
        .values({
          mediaId: item.id,
          provider: 'trakt',
          externalId: String(primary.ids.trakt),
          mediaKind: kind,
        })
        .onConflictDoNothing();
      return item;`, `      return groupedBindTraktAliasOnly(record,item);`);
  identity = replace(identity, `    return ingestMetadata({
      provider: 'trakt', externalId: String(primary.ids.trakt), kind, title: primary.title || verified.saved.title,
      runtimeMinutes: 'runtime' in primary ? (primary.runtime ?? undefined) : undefined,
    }, { mediaId: verified.saved.id });`, `    return groupedBindTraktAliasOnly(record,verified.saved);`);
  identity = replace(identity, `  return ingestMetadata({
    provider: 'trakt', externalId: String(primary.ids.trakt), kind, title,
    seasonNumber, episodeNumber: record.episode?.number,
    runtimeMinutes: record.episode?.runtime ?? undefined,
  }, { mediaId: verified.saved.id });`, `  return groupedBindTraktAliasOnly(record,verified.saved,{showId:show.id,tmdbId,seasonNumber});`);
  // Removed Trakt imports remain otherwise unchanged; old stored snapshots are not deleted.
  identity = replace(identity, 'CatalogueIdentityConflict, ingestMetadata, importTmdb', 'CatalogueIdentityConflict, importTmdb');
  identity += '\n'+aliasBinderSource;
  matcher = replace(matcher, 'async function matchChild(item: Candidate, parent: Parent, adapter: () => Promise<Tmdb | null>): Promise<Match> {',
    'async function matchChild(item: Candidate, parent: Parent, adapter: () => Promise<Tmdb | null>, publishSeason: ReturnType<typeof groupedSeasonPublisher>): Promise<Match> {');
  matcher = replace(matcher, '  const savedSeason = await ingestMetadata(canonicalSeason, { showId: parent.showId });',
    '  const savedSeason = await publishSeason(season,canonicalSeason,parent);');
  matcher = replace(matcher, '  const adapter = configured ?? (() => loading ??= getTmdb());', '  const adapter = configured ?? (() => loading ??= getTmdb());\n  const publishSeason = groupedSeasonPublisher();');
  matcher = replace(matcher, 'return parent ? await matchChild(item, parent, adapter)', 'return parent ? await matchChild(item, parent, adapter, publishSeason)');
  matcher += '\n'+seasonPublisherSource;
  const output = [identity,matcher];
  paths.forEach((path,index)=>writeFileSync(path,output[index]));
  return files.map((file,index)=>({file,inputSha256:hash(input[index]),outputSha256:hash(output[index])}));
}
