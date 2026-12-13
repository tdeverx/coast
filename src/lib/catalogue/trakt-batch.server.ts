import { eq, sql } from 'drizzle-orm';
import type { Metadata } from '#lib/providers/contracts.js';
import type { getTmdb } from '#lib/providers/tmdb/connection.server.js';
import { stagedHistoryLimit, type TraktRecord } from '#lib/providers/trakt/adapter.server.js';
import { getDb } from '#lib/server/db/index.js';
import { media, externalIds, metadataSnapshots } from '#lib/server/db/schema.js';
import { ProviderHttpError } from '#lib/server/security/provider-fetch.js';
import { mapConcurrent } from '#lib/server/utils/async.js';
import { anthologyTmdb, anthologyTrakt, isAnthologyRoot } from './anthology.server';
import { CatalogueIdentityConflict, loadSeries, lockCatalogueIdentities, catalogueDetails, snapshotValues } from './service.server';
import { insertMovies, prepareShowGroups, freshGuide, type Series } from './fresh-titles.server';

type Media = typeof media.$inferSelect;
type Prepared = Map<TraktRecord, () => Promise<Media | null>>;
type Context = {
  configured: () => ReturnType<typeof getTmdb>;
  loadedShows: Map<string, Metadata>;
  loadedMovies: Map<string, Metadata>;
  guides: Map<string, Metadata[]>;
  checkedShows: Set<string>;
  recentlyMissing: (showId: string, tmdb: string, episodeId: number) => boolean;
  refreshShow: (id:string,showId:string) => Promise<Media|null>;
};
type Candidate = { record: TraktRecord; metadata: Metadata; traktId: string };

const validId = (id: number | null | undefined) => Number.isSafeInteger(id) && Number(id) > 0;

// Catalogue rows exist independently of the member's activity. Only exact
// observed episode identities may gain a Trakt alias and source snapshot.
async function bindEpisodes(records: readonly TraktRecord[], results: Prepared) {
  const keys = records.flatMap(({movie,show,season,episode},idx) => {
    if (!show || !episode || movie || season || !validId(show.ids.tmdb) || !validId(show.ids.trakt) ||
        !validId(episode.ids.tmdb) || !validId(episode.ids.trakt) ||
        !Number.isSafeInteger(episode.season) || !Number.isSafeInteger(episode.number)) return [];
    return [{idx, parent:String(show.ids.tmdb), source:String(show.ids.trakt), tmdb:String(episode.ids.tmdb),
      trakt:String(episode.ids.trakt), season:episode.season, slot:episode.number}];
  });
  if (!keys.length) return;
  const matched = await getDb().transaction(async tx => {
    await lockCatalogueIdentities(tx, keys.flatMap(k=>['tmdb:episode:'+k.tmdb,'trakt:episode:'+k.trakt]));
    const found = await tx.select({index:sql<number>`i.idx`,item:media})
      .from(sql`jsonb_to_recordset(${JSON.stringify(keys)}::text::jsonb)
        as i(idx int,parent text,source text,tmdb text,trakt text,season int,slot int)
        join external_ids x on x.provider='tmdb' and x.media_kind='episode' and x.external_id=i.tmdb
        join episodes e on e.media_id=x.media_id and e.season_number=i.season and e.episode_number=i.slot
        join media root on root.id=e.show_id and not root.catalogue_excluded
        join media s on s.id=e.season_id and not s.catalogue_excluded
        join external_ids p on p.media_id=root.id and p.provider='tmdb' and p.media_kind='show' and p.external_id=i.parent
        join external_ids t on t.media_id=root.id and t.provider='trakt' and t.media_kind='show' and t.external_id=i.source`)
      .innerJoin(media,eq(media.id,sql`e.media_id`))
      .where(sql`not ${media.catalogueExcluded} and not ${isAnthologyRoot(sql`root.id`)}
        and not exists(select 1 from external_ids a where a.media_id=root.id and a.provider='tmdb'
          and a.media_kind='show' and a.external_id<>i.parent)
        and not exists(select 1 from external_ids a where a.provider='trakt' and a.media_kind='episode'
          and (a.external_id=i.trakt or a.media_id=e.media_id))`)
      .orderBy(media.id).for('update',{of:media});
    if (!found.length) return [];
    // A collection entry and a watch can have different metadata for the
    // same episode. Only collapse aliases after checking the parent, slot
    // and TMDB identity above. Keep ambiguous pairs out of the fast path.
    const byMedia = new Map<string, number>();
    const byTrakt = new Map<number, string>();
    for (const {item,index} of found) {
      const id = records[index].episode!.ids.trakt;
      byMedia.set(item.id, (byMedia.get(item.id) ?? id) === id ? id : 0);
      byTrakt.set(id, (byTrakt.get(id) ?? item.id) === item.id ? item.id : '');
    }
    const verified = found.filter(({item,index}) => {
      const id = records[index].episode!.ids.trakt;
      return byMedia.get(item.id) === id && byTrakt.get(id) === item.id;
    });
    if (!verified.length) return [];
    const first = new Map<string, (typeof found)[number]>();
    for (const row of verified) {
      const previous = first.get(row.item.id);
      if (!previous || row.index < previous.index) first.set(row.item.id, row);
    }
    const batch = [...first.values()].map(row=>({...row,episode:records[row.index].episode!}));
    await tx.insert(externalIds).values(batch.map(({item,episode})=>({
      mediaId:item.id,provider:'trakt',externalId:String(episode.ids.trakt),mediaKind:'episode' as const,
    })));
    await tx.insert(metadataSnapshots).values(batch.map(({item,episode})=>{
      const raw: Metadata = {provider:'trakt',kind:'episode',externalId:String(episode.ids.trakt),
        title:episode.title||'Episode '+episode.number,seasonNumber:episode.season,episodeNumber:episode.number,
        runtimeMinutes:episode.runtime??undefined};
      return {mediaId:item.id,provider:'trakt',language:'en-US',region:'GB',...snapshotValues(raw),raw:{...raw}};
    })).onConflictDoNothing();
    return verified;
  });
  for (const {index,item} of matched) results.set(records[index],async()=>item);
}

// Compare the complete native and canonical keys, including the owning series.
// Ambiguous roots, moved episodes and anthologies stay with resolveTrakt.
async function reuseSeries(records: readonly TraktRecord[], results: Prepared) {
  const keys = records.flatMap(({movie, show, season, episode}, index) => {
    if (movie || !show || season || !validId(show.ids.trakt) || !validId(show.ids.tmdb) ||
        (episode && (!validId(episode.ids.trakt) || !validId(episode.ids.tmdb)))) return [];
    return [{ idx: index, trakt: String(show.ids.trakt), tmdb: String(show.ids.tmdb),
      native: episode && String(episode.ids.trakt), canonical: episode && String(episode.ids.tmdb) }];
  });
  if (!keys.length) return;
  const rows = await getDb().select({ index: sql<number>`i.idx`, item: media })
    .from(sql`jsonb_to_recordset(${JSON.stringify(keys)}::text::jsonb)
      as i(idx int, trakt text, tmdb text, native text, canonical text)
      join external_ids x on x.provider='trakt' and x.media_kind='show' and x.external_id=i.trakt
      join media root on root.id=x.media_id and root.kind='show' and not root.catalogue_excluded
      join external_ids t on t.media_id=root.id and t.provider='tmdb' and t.media_kind='show' and t.external_id=i.tmdb
      left join external_ids a on a.provider='trakt' and a.media_kind='episode' and a.external_id=i.native
      left join episodes e on e.media_id=a.media_id and e.show_id=root.id`)
    .innerJoin(media, sql`${media.id}=case when i.native is null then root.id else e.media_id end`)
    .where(sql`not ${media.catalogueExcluded} and not ${isAnthologyRoot(sql`root.id`)}
      and not exists(select 1 from external_ids other where other.media_id=root.id and other.provider='tmdb'
        and other.media_kind='show' and other.external_id<>i.tmdb)
      and not exists(select 1 from external_ids story where story.media_kind='season' and
        ((story.provider=${anthologyTmdb} and story.external_id=i.tmdb) or
         (story.provider=${anthologyTrakt} and story.external_id=i.trakt)))
      and (i.native is null or exists(select 1 from external_ids c where c.provider='tmdb'
        and c.media_kind='episode' and c.media_id=e.media_id and c.external_id=i.canonical))`);
  for (const row of rows) results.set(records[row.index], async () => row.item);
}

/** A tracking window may span several catalogue pages. Prepare every page
 * so the tail never falls back to one lookup per episode. */
export async function prepareTraktCatalogue(records: readonly TraktRecord[], resolve: (record: TraktRecord) => Promise<Media|null>, context: Context, parallel = 1) {
  const results: Prepared = new Map();
  // Verify existing parent and leaf identities across a bounded tracking
  // window. Only unresolved items need the smaller catalogue write pages.
  const identityWindow = 1000;
  for (let offset = 0; offset < records.length; offset += identityWindow)
    await reuseSeries(records.slice(offset,offset + identityWindow),results);
  const pending = records.filter(record => !results.has(record));
  for (let offset = 0; offset < pending.length; offset += stagedHistoryLimit) {
    const page = pending.slice(offset, offset + stagedHistoryLimit);
    const prepared = await preparePage(page, resolve, context, parallel);
    for (const [record, result] of prepared) results.set(record, result);
  }
  return results;
}

async function preparePage(incoming: readonly TraktRecord[], resolve: (record: TraktRecord) => Promise<Media|null>, context: Context, parallel: number) {
  const results: Prepared = new Map();
  const groups = new Map<string,TraktRecord[]>();
  // Preflight episode aliases as a set. An existing or ambiguous identity
  // stays with the ordinary resolver. The insert rechecks ownership under lock.
  const episodeKeys = incoming.flatMap(({ episode }) => episode && validId(episode.ids.tmdb) && validId(episode.ids.trakt)
    ? [sql`('trakt',${String(episode.ids.trakt)})`, sql`('tmdb',${String(episode.ids.tmdb)})`] : []);
  const existingEpisodes = new Set<string>();
  if (episodeKeys.length) {
    const rows = await getDb().select({ provider: externalIds.provider, id: externalIds.externalId })
      .from(externalIds).where(sql`${externalIds.mediaKind}='episode' and (${externalIds.provider},${externalIds.externalId}) in
        (values ${sql.join(episodeKeys,sql`,`)})`);
    for (const row of rows) existingEpisodes.add(row.provider + ':' + row.id);
  }
  const moviesById = incoming.filter(record => record.movie && !record.show && !record.episode && !record.season &&
    validId(record.movie.ids.tmdb) && validId(record.movie.ids.trakt));
  const known = new Set<string>();
  if (moviesById.length) {
    const rows = await getDb().select({item:media,provider:externalIds.provider,externalId:externalIds.externalId})
      .from(externalIds).innerJoin(media,eq(media.id,externalIds.mediaId))
      .where(sql`${externalIds.mediaKind}='movie' and (${externalIds.provider},${externalIds.externalId}) in
        (values ${sql.join(moviesById.flatMap(({movie})=>[sql`('tmdb',${String(movie!.ids.tmdb)})`,sql`('trakt',${String(movie!.ids.trakt)})`]),sql`,`)})`);
    for (const row of rows) {
      if (row.provider === 'tmdb') known.add(row.externalId);
      else if (!row.item.catalogueExcluded && row.item.kind === 'movie') {
        for (const record of moviesById) if (String(record.movie!.ids.trakt) === row.externalId)
          results.set(record, async () => row.item);
      }
    }
  }
  for (const record of incoming) {
    if (results.has(record)) continue;
    const {movie,show} = record;
    const root = movie ?? show;
    if (!root || !validId(root.ids.tmdb) || !validId(root.ids.trakt) || (movie && !moviesById.includes(record))) continue;
    const key = (movie?'movie:':'show:')+root.ids.tmdb;
    const group = groups.get(key) ?? [];
    group.push(record);
    groups.set(key,group);
  }
  if (!groups.size) return results;
  const adapter = await context.configured();
  if (!adapter) return results;
  const newMovies: Candidate[] = [];
  // Resolve show identities for episode groups as a set. Never assign a
  // parent's identity to an episode, even temporarily.
  const parents = new Map<TraktRecord,TraktRecord>();
  for (const [first] of groups.values()) {
    if (first.show && (first.episode || first.season)) parents.set(first, {show:first.show});
  }
  await reuseSeries([...parents.values()], results);
  const fresh = new Set<TraktRecord>();
  const claims = [...groups.values()].flatMap(group => {
    const [record] = group;
    if (!record.show || record.movie || results.has(parents.get(record)!) ||
        !group.every(({show}) => show?.ids.trakt===record.show!.ids.trakt &&
          show?.ids.tvdb===record.show!.ids.tvdb)) return [];
    fresh.add(record);
    return [sql`('tmdb','show',${String(record.show.ids.tmdb)})`,sql`('trakt','show',${String(record.show.ids.trakt)})`,
      sql`(${anthologyTmdb},'season',${String(record.show.ids.tmdb)})`,sql`(${anthologyTrakt},'season',${String(record.show.ids.trakt)})`];
  });
  const owned = new Set(claims.length ? (await getDb().execute<{external_id:string}>(sql`
    select external_id from external_ids where (provider,media_kind,external_id) in
      (values ${sql.join(claims,sql`,`)})`)).map(x=>x.external_id) : []);
  async function attempt(record:TraktRecord | null, work:()=>Promise<Media|null>) {
    try {
      const item = await work();
      if (record) results.set(record, async () => item);
      return item;
    } catch (error) {
      // The original issue handler must still see this exact diagnostic.
      if (!(error instanceof CatalogueIdentityConflict || (error instanceof ProviderHttpError && [404,410].includes(error.status)))) throw error;
      if (record) results.set(record, async () => { throw error; });
    }
  }
  const load = async (group: TraktRecord[], newShows: Series<TraktRecord>[]) => {
    const first = group[0];
    if (first.movie) {
      const id=String(first.movie.ids.tmdb);
      if (known.has(id) || group.some(r=>r.movie?.ids.trakt!==first.movie!.ids.trakt)) {
        await attempt(first,()=>resolve(first));
        return;
      }
      let raw: Metadata;
      try { raw = await adapter.details('movie',id,false); }
      catch (error) {
        if (!(error instanceof ProviderHttpError && [404,410].includes(error.status))) throw error;
        results.set(first,async () => { throw error; });
        return;
      }
      context.loadedMovies.set(id,raw);
      if (raw.kind!=='movie' || raw.provider!=='tmdb' || raw.externalId!==id ||
          raw.recommendations?.length || raw.children?.length ||
          group.some(r=>r.movie?.ids.imdb && r.movie.ids.imdb!==raw.externalIds?.imdb)) {
        await attempt(first,()=>resolve(first));
        return;
      }
      newMovies.push({record:first, metadata:raw, traktId:String(first.movie.ids.trakt)});
      return;
    }
    const tmdb = String(first.show!.ids.tmdb), trakt = String(first.show!.ids.trakt);
    if (fresh.has(first) && !owned.has(tmdb) && !owned.has(trakt)) {
      try {
        const raw = await catalogueDetails(adapter,'show',tmdb);
        context.loadedShows.set(tmdb,raw);
        if (freshGuide(raw, tmdb)) {
          const guide = await loadSeries(adapter,raw,1);
          context.guides.set(tmdb,guide);
          newShows.push({record:parents.get(first) ?? first,metadata:raw,traktId:trakt,guide,tvdbHint:first.show!.ids.tvdb});
          return;
        }
      } catch (error) {
        if (!(error instanceof CatalogueIdentityConflict || (error instanceof ProviderHttpError && [404,410].includes(error.status)))) throw error;
        for (const record of group) results.set(record,async()=>{throw error;});
      }
    }
  };
  await prepareShowGroups([...groups.values()], parallel, results, load, ({metadata}) => {
    context.checkedShows.add(metadata.externalId);
    context.guides.delete(metadata.externalId);
    context.loadedShows.delete(metadata.externalId);
  });
  await insertMovies(newMovies,results);
  // Different feeds may omit optional movie fields. Share only a successful
  // bulk insert whose Trakt, TMDB and supplied IMDb IDs all agreed above.
  for (const {record,metadata} of newMovies) {
    const saved = results.get(record);
    if (saved) for (const row of groups.get('movie:'+metadata.externalId)!) results.set(row,saved);
  }
  // Resolve one parent per group. A missing catalogue slot can require an
  // update of the whole show. Existing TMDB episodes only need Trakt aliases.
  await mapConcurrent([...groups.values()], Math.max(1, Math.floor(4 / parallel)), async group => {
    const first = group[0];
    if (!first.show || first.movie || results.has(first)) return;
    const tmdb = String(first.show.ids.tmdb);
    const parent = parents.get(first) ?? first;
    const prepared = results.get(parent);
    const root = prepared ? await prepared() : await attempt(parent,()=>resolve(parent));
    if (root?.kind !== 'show' || context.checkedShows.has(tmdb)) return;
    const gap = group.some(({episode:e}) => e && validId(e.ids.tmdb) && validId(e.ids.trakt)
      && !existingEpisodes.has('tmdb:'+e.ids.tmdb) && !existingEpisodes.has('trakt:'+e.ids.trakt)
      && !context.recentlyMissing(root.id, tmdb, e.ids.tmdb!));
    if (gap) await attempt(null,()=>context.refreshShow(tmdb,root.id));
  });
  await bindEpisodes(incoming.filter(r=>r.episode && !results.has(r)),results);
  for (const parent of parents.values()) results.delete(parent);
  return results;
}
