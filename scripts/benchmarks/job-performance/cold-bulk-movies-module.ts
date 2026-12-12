/** Cold-only movie research. The scoped map lets the real importer consume the
 * original provider result (including failures) if publication falls back. */
import {movies} from '#lib/server/db/schema.js';
import {coldMovieReads} from '#lib/catalogue/service.server.js';
function createColdMovieBatch() {
  let loading:ReturnType<typeof getTmdb>|undefined;
  return async (wave:TraktRootGroup[])=>{
    const none=new Set<string>();
    const candidates=wave.filter(group=>group.kind==='movie' && !group.deferred &&
      group.ids.tmdb && group.ids.trakt && group.references.every(ref=>!ref.deferredReason &&
      String(ref.record.movie?.ids.tmdb)===group.ids.tmdb && String(ref.record.movie?.ids.trakt)===group.ids.trakt));
    if(!candidates.length)return none;
    const preflight=await getDb().execute<{id:string}>(sql`
      select v.tmdb as id from (values ${sql.join(candidates.map(group=>sql`(${group.ids.tmdb}::text,${group.ids.trakt}::text)`),sql`,`)}) v(tmdb,trakt)
      where not exists(select 1 from external_ids where media_kind='movie' and
        ((provider='tmdb' and external_id=v.tmdb) or (provider='trakt' and external_id=v.trakt)))
      and not exists(select 1 from trakt_catalogue_issues where kind='movie' and external_id=v.trakt)`);
    const fresh=candidates.filter(group=>preflight.some(row=>row.id===group.ids.tmdb));
    if(!fresh.length)return none;
    const adapter=await (loading??=getTmdb());
    if(!adapter?.cacheScope)return none;
    const reads=coldMovieReads.getStore()!;
    const batch=(await mapConcurrent(fresh,4,async group=>{
      const id=group.ids.tmdb!;
      const pending=adapter.details('movie',id,false);
      reads.set(adapter.cacheScope+':'+id,pending);
      // Failure classification and retry decisions belong to the original matcher.
      const raw=await pending.catch(()=>null);
      if(!raw||raw.provider!=='tmdb'||raw.kind!=='movie'||raw.externalId!==id||
          raw.collection||raw.recommendations?.length||raw.children?.length||
          (group.ids.imdb && group.ids.imdb!==raw.externalIds?.imdb))return null;
      const mediaId=crypto.randomUUID(),values=snapshotValues(raw);
      const aliases=Object.entries({...raw.externalIds,tmdb:id,trakt:group.ids.trakt!})
        .map(([provider,externalId])=>({mediaId,provider,externalId,mediaKind:'movie' as const}));
      return {group,mediaId,raw,values,aliases};
    })).filter(row=>row!==null);
    if(!batch.length)return none;
    const aliases=batch.flatMap(row=>row.aliases);
    const keys=aliases.map(row=>row.provider+':movie:'+row.externalId).sort();
    if(new Set(keys).size!==keys.length)return none;
    return getDb().transaction(async tx=>{
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(value,0)) from
        unnest(array[${sql.join(keys.map(key=>sql`${key}`),sql`,`)}]::text[]) with ordinality t(value,seq) order by seq`);
      const clashes=await tx.execute(sql`select 1 from external_ids where media_kind='movie' and (provider,external_id) in
        (${sql.join(aliases.map(row=>sql`(${row.provider},${row.externalId})`),sql`,`)}) limit 1`);
      if(clashes.length)return none;
      await tx.insert(media).values(batch.map(({mediaId,values})=>({
        id:mediaId,kind:'movie' as const,title:values.title,originalTitle:values.originalTitle,
        overview:values.overview,posterPath:values.posterPath,backdropPath:values.backdropPath,
        releaseDate:values.releaseDate,year:values.releaseDate?Number(values.releaseDate.slice(0,4)):null,
        runtimeMinutes:values.runtimeMinutes,genres:values.genres??[]
      })));
      await tx.insert(movies).values(batch.map(({mediaId})=>({mediaId})));
      await tx.insert(externalIds).values(aliases);
      const features=batch.flatMap(({mediaId,raw})=>raw.tasteFeatures===undefined?[]:[
        {workId:mediaId,provider:'tmdb',features:raw.tasteFeatures}
      ]);
      if(features.length)await tx.insert(workFeatures).values(features);
      await tx.insert(metadataSnapshots).values(batch.map(({mediaId,raw,values})=>({
        mediaId,provider:'tmdb',language:raw.language||'en-US',region:raw.region||'GB',...values,
        raw:{...raw,detailLoaded:true,detailVersion:3,detailsUpdatedAt:new Date().toISOString()}
      })));
      return new Set(batch.map(row=>row.group.key));
    });
  };
}
