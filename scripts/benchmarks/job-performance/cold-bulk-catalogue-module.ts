/** Research only. The first match establishes a real show, season, placement and
 * provider cache entry. All other exact, new slots publish together. */
import { metadataSnapshots, workFeatures } from '#lib/server/db/schema.js';
import { getTmdb } from '#lib/providers/tmdb/connection.server.js';
import { refreshEpisodeMembership, snapshotValues } from '#lib/catalogue/service.server.js';
import { remoteSeason } from '#lib/catalogue/tmdb-match.server.js';
import { isAnthologyRoot } from '#lib/catalogue/anthology.server.js';
import type { TraktRootGroup, MetadataTarget } from './grouped-plan-experiment';

async function publishColdEpisodes(group:TraktRootGroup, pending:Set<number>, match:ReturnType<typeof createTraktImportMatcher>, misses:Set<string>, commit:(keys:Set<string>)=>Promise<void>) {
  const resolved = new Set<string>();
  const {tmdb,trakt} = group.ids;
  if (group.deferred || group.kind !== 'show' || !tmdb || !trakt) return resolved;
  const keys = new Set(group.references.filter(ref => pending.has(ref.index) && !ref.deferredReason).map(ref=>ref.targetKey));
  const bySeason = new Map<number,MetadataTarget[]>();
  for (const target of group.targets) {
    const {episode,show} = target.record;
    if (target.kind !== 'episode' || !keys.has(target.key) || !episode?.ids.tmdb || !episode.ids.trakt ||
        String(show?.ids.tmdb) !== tmdb || String(show.ids.trakt) !== trakt ||
        String(episode.ids.tmdb) !== target.ids.tmdb || String(episode.ids.trakt) !== target.ids.trakt) continue;
    const targets = bySeason.get(episode.season) ?? [];
    targets.push(target);
    bySeason.set(episode.season,targets);
  }
  if (![...bySeason.values()].some(group=>group.length>=2)) return resolved;
  let loading:ReturnType<typeof getTmdb>|undefined;

  for (const [number,targets] of bySeason) {
    if (targets.length<2) continue;
    const [seed,...others] = targets;
    const anchor = await match(seed.record);
    if (anchor === null) { misses.add(seed.key); continue; }
    if (anchor?.kind !== 'episode') continue;
    resolved.add(seed.key);
    const adapter=await (loading??=getTmdb());
    if (!adapter?.cacheScope) continue;
    const season = remoteSeason.peek(`${adapter.cacheScope}:${tmdb}:${number}`);
    if (!season?.children || season.externalId !== tmdb+':season:'+number) continue;
    const slots = new Map(season.children.map(row=>[row.episodeNumber,row]));
    if (slots.size !== season.children.length ||
        new Set(season.children.map(row=>row.externalId)).size !== slots.size ||
        slots.get(seed.episodeNumber)?.externalId !== seed.ids.tmdb) continue;
    const candidates = others.flatMap(target=>{
      const row = slots.get(target.episodeNumber);
      if (row?.kind !== 'episode' || row.provider !== 'tmdb' || row.externalId !== target.ids.tmdb ||
          row.seasonNumber !== number || row.externalIds) return [];
      return [{target,raw:row,values:snapshotValues(row),id:crypto.randomUUID()}];
    });
    if (!candidates.length) continue;
    const [parent] = await getDb().select().from(episodes).where(eq(episodes.mediaId,anchor.id));
    if (!parent?.seasonId || parent.seasonNumber !== number || parent.episodeNumber !== seed.episodeNumber) continue;
    const {showId,seasonId} = parent;
    for (let at=0;at<candidates.length;at+=64) {
      const batch = candidates.slice(at,at+64);
      const aliases = batch.flatMap(({id,target})=> (['tmdb','trakt'] as const).map(provider=>({
        mediaId:id, provider, externalId:target.ids[provider]!, mediaKind:'episode' as const
      })));
      const keys = aliases.map(row=>row.provider+':episode:'+row.externalId).sort();
      const saved = await getDb().transaction(async tx=>{
        await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(value,0))
          from unnest(array[${sql.join(keys.map(key=>sql`${key}`),sql`,`)}]::text[]) with ordinality t(value,seq) order by seq`);
        await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${'show:'+showId},0))`);
        // Existing catalogue slots, unresolved issues and non-standard mappings
        // must use the regular matcher and its review lifecycle.
        const [valid] = await tx.execute(sql`
          select 1 from media p
          join seasons s on s.show_id=p.id and s.media_id=${seasonId} and s.season_number=${number}
          join media m on m.id=s.media_id and not m.catalogue_excluded
          where p.id=${showId} and not p.catalogue_excluded and not ${isAnthologyRoot(showId)}
          and exists (select 1 from external_ids where media_id=p.id and provider='tmdb' and media_kind='show' and external_id=${tmdb})
          and exists (select 1 from external_ids where media_id=p.id and provider='trakt' and media_kind='show' and external_id=${trakt})
          and exists (select 1 from external_ids where media_id=s.media_id and provider='tmdb' and media_kind='season' and external_id=${season.externalId})
          and not exists (select 1 from external_ids where provider='tmdb' and
            ((media_id=p.id and external_id<>${tmdb}) or (media_id=s.media_id and external_id<>${season.externalId})))
          and not exists (select 1 from episodes where show_id=p.id and season_number=${number}
            and episode_number in (${sql.join(batch.map(e=>sql`${e.raw.episodeNumber}`),sql`,`)}))
          and not exists (select 1 from external_ids where media_kind='episode' and (provider,external_id) in
            (${sql.join(aliases.map(a=>sql`(${a.provider},${a.externalId})`),sql`,`)}))
          and not exists (select 1 from trakt_catalogue_issues where kind='episode'
            and external_id in (${sql.join(batch.map(e=>sql`${e.target.ids.trakt}`),sql`,`)}))`);
        if (!valid) return false;
        await tx.insert(media).values(batch.map(({id,values})=>({
          id, kind:'episode' as const, title:values.title, originalTitle:values.originalTitle,
          overview:values.overview,posterPath:values.posterPath,backdropPath:values.backdropPath,
          releaseDate:values.releaseDate,year:values.releaseDate?Number(values.releaseDate.slice(0,4)):null,
          runtimeMinutes:values.runtimeMinutes,genres:values.genres??[]
        })));
        await tx.insert(episodes).values(batch.map(({id,raw})=>({
          mediaId:id,showId,seasonId,seasonNumber:number,episodeNumber:raw.episodeNumber!,
          isSpecial:number===0,runtimeMinutes:raw.runtimeMinutes
        })));
        await tx.insert(externalIds).values(aliases);
        await tx.insert(metadataSnapshots).values(batch.map(({id,values,raw})=>({
          mediaId:id,provider:'tmdb',language:raw.language||'en-US',region:raw.region||'GB',...values,raw:{...raw}
        })));
        const features = batch.flatMap(({id,raw})=>raw.tasteFeatures===undefined?[]:[{workId:id,provider:'tmdb',features:raw.tasteFeatures}]);
        if (features.length) await tx.insert(workFeatures).values(features);
        // The batch is one season. A single refresh reads all newly inserted children.
        await refreshEpisodeMembership(tx,batch[0].id);
        return true;
      });
      if (saved) for (const row of batch) resolved.add(row.target.key);
    }
    if (resolved.size>=20) {
      await commit(resolved);
      resolved.clear();
      await jobCheckpoint();
    }
  }
  return resolved;
}
