import { expect, spyOn, test } from 'bun:test';
import { eq, inArray } from 'drizzle-orm';
import { getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { createTraktResolver } from '../src/lib/catalogue/trakt-identity.server';
import { importTmdbTitle, ingestMetadata, refreshMedia } from '../src/lib/catalogue/service.server';
import { TmdbAdapter } from '../src/lib/providers/tmdb/adapter.server';
import { stagedHistoryLimit } from '../src/lib/providers/trakt/adapter.server';
import * as tmdb from '../src/lib/providers/tmdb/connection.server';
import { ProviderHttpError } from '../src/lib/server/security/provider-fetch';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const movie = (id:number) => ({movie:{title:'Source movie',ids:{trakt:id+500,tmdb:id}}});
const episode = (number:number,season=1,show=9810000) => ({
  show:{title:'Source show',ids:{trakt:show,tmdb:show}},
  episode:{season,number,title:'Source '+number,runtime:37,ids:{trakt:show+season*100+number+500,tmdb:show+season*100+number}},
});
const tmdbEpisode = (n:number,season=1,show=9810000) => ({
  name:'Canonical '+n, id:show+season*100+n,season_number:season,episode_number:n,runtime:45,
  guest_stars:[{id:1,name:'Guest'}],air_date:'2025-04-03',
});

run('a movie batch keeps its snapshots, aliases, features and collection relations through repeats',async()=>{
  const db=getDb(), records=Array.from({length:10},(_,i)=>movie(9820000+i));
  const reads:number[]=[];
  let active=0,peak=0;
  const fake=spyOn(tmdb,'getTmdb').mockResolvedValue(new TmdbAdapter(async path=>{
    const id=Number(path.split('?')[0].split('/').pop());
    reads.push(id);
    peak=Math.max(++active,peak);
    await Bun.sleep(10);
    active--;
    return {id,title:'Canonical '+id,external_ids:{imdb_id:'tt'+id},genres:[{name:'Drama'}],runtime:90,
      belongs_to_collection:[9820001,9820002,9820020].includes(id)?{id:9819900,name:'Series'}:undefined};
  }));
  try {
    const resolve=createTraktResolver();
    const collected=movie(9820001);
    collected.movie.title='Alternate display title';
    await resolve.prepare([...records,collected]);
    const items=await Promise.all(records.map(resolve));
    expect((await resolve(collected))?.id).toBe(items[1]?.id);
    expect(peak).toBe(8);
    expect(reads).toHaveLength(10);
    expect(items.map(item=>item?.title)).toEqual(records.map(row=>'Canonical '+row.movie.ids.tmdb));
    const ids=items.map(row=>row!.id);
    const snapshots=await db.select().from(s.metadataSnapshots).where(inArray(s.metadataSnapshots.mediaId,ids));
    expect(snapshots).toHaveLength(10);
    expect(snapshots.every(row=>row.provider==='tmdb' && row.raw.detailLoaded && row.raw.detailVersion===3 && row.genres?.[0]==='Drama')).toBe(true);
    expect(await db.select().from(s.workFeatures).where(inArray(s.workFeatures.workId,ids))).toHaveLength(10);
    expect(await db.select().from(s.externalIds).where(inArray(s.externalIds.mediaId,ids))).toHaveLength(30);
    const parents=await db.select().from(s.mediaRelationships).where(inArray(s.mediaRelationships.childId,[ids[1],ids[2]]));
    expect(parents).toHaveLength(2);
    expect(parents[0].parentId).toBe(parents[1].parentId);
    await resolve.prepare(records);
    expect((await Promise.all(records.map(resolve))).map(item=>item?.id)).toEqual(ids);
    expect(reads).toHaveLength(10);
    const later=movie(9820020);
    // Fill one lookup page with distinct source descriptions of known works.
    // A title past that boundary must be loaded during prepare, before resolve.
    const firstPage = Array.from({ length: stagedHistoryLimit }, (_, index) => ({
      movie: { ...records[index % records.length].movie, title: 'Observed title ' + index },
    }));
    await resolve.prepare([...firstPage, later]);
    expect(reads).toContain(later.movie.ids.tmdb);
    const sequel=await resolve(later);
    const [relation]=await db.select().from(s.mediaRelationships).where(eq(s.mediaRelationships.childId,sequel!.id));
    expect(relation.parentId).toBe(parents[0].parentId);
  } finally { fake.mockRestore(); }
});

run('ordinary and bundled seasons retain distinct TMDB and Trakt snapshots, including untracked siblings',async()=>{
  const db=getDb(), records=[episode(1),episode(2),episode(3),episode(1,2),episode(2,2),episode(3,2)];
  const reads:URL[]=[];
  const credits={cast:[{id:2,name:'First cast member'}]};
  const fake=spyOn(tmdb,'getTmdb').mockResolvedValue(new TmdbAdapter(async path=>{
    const url=new URL(path,'https://fixture.invalid');
    reads.push(url);
    if (url.pathname.endsWith('/season/2')) return {id:9810032,season_number:2,episodes:[1,2,3].map(n=>tmdbEpisode(n,2)),credits};
    if (url.pathname!=='/3/tv/9810000') throw new Error('Unexpected metadata request');
    return {id:9810000,name:'New show',seasons:[1,2].map(n=>({id:9810030+n,season_number:n})),
      'season/1':{season_number:1,episodes:[1,2,3,4].map(n=>tmdbEpisode(n))},'season/1/credits':credits,
      // A partial append must never shadow the authoritative standalone response.
      'season/2':{season_number:2,episodes:[tmdbEpisode(1,2)]}};
  },'en-US','GB',crypto.randomUUID()));
  try {
    const resolve=createTraktResolver();
    const collected=episode(1);
    collected.show.title='Another localised title';
    collected.episode.runtime=38;
    await resolve.prepare([...records,collected]);
    // No per-watch fallback should remain after preparing the mixed feed.
    const aliases=await db.select().from(s.externalIds).where(inArray(s.externalIds.externalId,
      records.map(row=>String(row.episode.ids.trakt))));
    expect(aliases.filter(row=>row.provider==='trakt' && row.mediaKind==='episode')).toHaveLength(6);
    const items=await Promise.all(records.map(resolve));
    expect((await resolve(collected))?.id).toBe(items[0]?.id);
    expect(reads).toHaveLength(2);
    expect(reads[0].searchParams.get('append_to_response')).toContain('season/1,season/1/credits,season/2,season/2/credits');
    expect(items.map(row=>row?.title)).toEqual(records.map(record=>'Canonical '+record.episode.number));
    const ids=items.map(row=>row!.id);
    const snapshots=await db.select().from(s.metadataSnapshots).where(inArray(s.metadataSnapshots.mediaId,ids));
    expect(snapshots).toHaveLength(12);
    expect(snapshots.filter(row=>row.provider==='trakt' && row.runtimeMinutes===37)).toHaveLength(6);
    expect(snapshots.filter(row=>row.provider==='tmdb' && row.runtimeMinutes===45 && Array.isArray(row.raw.cast))).toHaveLength(6);
    const episodes=await db.select().from(s.episodes).where(inArray(s.episodes.mediaId,ids));
    expect(await db.select().from(s.episodes).where(eq(s.episodes.showId,episodes[0].showId))).toHaveLength(7);
    expect(new Set(episodes.map(row=>row.seasonId)).size).toBe(2);
    await resolve.prepare(records);
    expect((await Promise.all(records.map(resolve))).map(item=>item?.id)).toEqual(ids);
    expect(reads).toHaveLength(2);
  } finally { fake.mockRestore(); }
});

run('a wrong first episode ID does not block siblings or republish a cached season on the next page', async () => {
  const db = getDb(), show = 9840000;
  let requests = 0;
  const fake = spyOn(tmdb, 'getTmdb').mockResolvedValue(new TmdbAdapter(async path => {
    requests++;
    const season = { id: show + 30, season_number: 1, episodes: [1, 2, 3].map(n => tmdbEpisode(n, 1, show)) };
    const credits = { cast: [] };
    if (path.includes('/season/1?')) return { ...season, credits };
    return { id: show, name: 'Test show', seasons: [{ id: season.id, season_number: 1 }],
      'season/1': season, 'season/1/credits': credits };
  }, 'en-US', 'GB', crypto.randomUUID()));
  try {
    const resolve = createTraktResolver();
    const [wrong, second, third] = [1, 2, 3].map(n => episode(n, 1, show));
    wrong.episode.ids.tmdb = show + 999;
    await resolve.prepare([wrong, second]);
    expect(await resolve(wrong)).toBeNull();
    const reads = requests;
    const retry = createTraktResolver();
    await retry.prepare([wrong]);
    expect(await retry(wrong)).toBeNull();
    expect(await createTraktResolver()(wrong)).toBeNull();
    expect(requests).toBe(reads);
    const saved = await resolve(second);
    expect(saved?.title).toBe('Canonical 2');
    const [placed] = await db.select().from(s.episodes).where(eq(s.episodes.mediaId, saved!.id));
    const season = eq(s.metadataSnapshots.mediaId, placed.seasonId!);
    const [before] = await db.select().from(s.metadataSnapshots).where(season);
    await resolve.prepare([second, third]);
    expect((await resolve(second))?.id).toBe(saved!.id);
    expect((await resolve(third))?.title).toBe('Canonical 3');
    const [after] = await db.select().from(s.metadataSnapshots).where(season);
    expect(after.updatedAt).toEqual(before.updatedAt);
    expect(await db.select().from(s.episodes).where(eq(s.episodes.showId, placed.showId))).toHaveLength(3);
  } finally { fake.mockRestore(); }
});

run('pre-existing aliases, collisions, missing movies and throttling preserve the normal resolution decisions',async()=>{
  const id=9830000;
  const existing=await ingestMetadata({kind:'movie',provider:'tmdb',externalId:String(id),title:'Existing'},{complete:true});
  const linked=await ingestMetadata({kind:'movie',provider:'imdb',externalId:'tt'+(id+1),title:'Known by IMDb'});
  const reads:number[]=[];
  const fake=spyOn(tmdb,'getTmdb').mockResolvedValue(new TmdbAdapter(async path=>{
    const n=Number(path.split('?')[0].split('/').pop());
    reads.push(n);
    if(n===id+2) throw new ProviderHttpError(404);
    if(n===id+3) throw new ProviderHttpError(429);
    return {id:n,title:'From provider',external_ids:{imdb_id:'tt'+n}};
  }));
  try {
    const resolve=createTraktResolver();
    const records=[movie(id),movie(id+1),movie(id+2),movie(id+4)];
    await resolve.prepare(records);
    expect((await resolve(records[0]))?.id).toBe(existing.id);
    expect((await resolve(records[1]))?.id).toBe(linked.id);
    await expect(resolve(records[2])).rejects.toMatchObject({status:404});
    expect((await resolve(records[3]))?.title).toBe('From provider');
    expect(reads.sort()).toEqual([id+1,id+2,id+4]);
    await expect(resolve.prepare([movie(id+3)])).rejects.toMatchObject({status:429});
  } finally { fake.mockRestore(); }
});

run('a missing episode refreshes every season once without adding tracking for siblings', async () => {
  const id = 9880000;
  const root = await ingestMetadata({ provider:'tmdb', externalId:String(id), kind:'show', title:'Existing show' });
  const rows = [episode(1,3,id),episode(2,3,id)];
  const paths: string[] = [];
  const fake = spyOn(tmdb,'getTmdb').mockResolvedValue(new TmdbAdapter(async path => {
    const pathname = new URL(path,'https://fixture.invalid').pathname;
    paths.push(pathname);
    if (pathname === '/3/tv/9880000') return {id,name:'Existing show',seasons:[0,3,4].map(season_number=>({id:id+season_number,season_number}))};
    if (pathname.endsWith('/season/0')) return {id,season_number:0,episodes:[tmdbEpisode(1,0,id)]};
    if (pathname.endsWith('/season/4')) return {id:id+4,season_number:4,episodes:[tmdbEpisode(1,4,id)]};
    if (pathname !== '/3/tv/9880000/season/3') throw new Error('Refetched an existing title');
    return { id:9880033,season_number:3,episodes:[1,2,3].map(n=>tmdbEpisode(n,3,id)),credits:{cast:[]} };
  },'en-US','GB',crypto.randomUUID()));
  try {
    const resolve = createTraktResolver();
    await resolve.prepare(rows);
    const first = await Promise.all(rows.map(resolve));
    expect(first.map(item=>item?.title)).toEqual(['Canonical 1','Canonical 2']);
    const children = await getDb().select().from(s.episodes).where(eq(s.episodes.showId, root.id));
    expect(children).toHaveLength(5);
    expect(children.filter(row=>row.isSpecial)).toHaveLength(1);
    const others = children.filter(child=>!first.some(row=>row?.id===child.mediaId)).map(row=>row.mediaId);
    const aliases = await getDb().select().from(s.externalIds).where(inArray(s.externalIds.mediaId,others));
    expect(aliases.map(row=>row.provider)).toEqual(['tmdb','tmdb','tmdb']);
    expect(await getDb().select().from(s.trackingState).where(inArray(s.trackingState.mediaId,others))).toHaveLength(0);
    const next = createTraktResolver();
    await next.prepare(rows);
    expect((await Promise.all(rows.map(next))).map(item=>item?.id)).toEqual(first.map(item=>item?.id));
    expect(paths.sort()).toEqual(['/3/tv/9880000','/3/tv/9880000/season/0','/3/tv/9880000/season/3','/3/tv/9880000/season/4']);
  } finally { fake.mockRestore(); }
});

run('multiple new series, repeats and standalone titles retain separate parents in a shared batch', async () => {
  const db = getDb();
  const records = [episode(1,1,9890010),episode(1,1,9891010),episode(1,1,9890010),
    {show:{title:'Standalone',ids:{trakt:9892010,tmdb:9892010}}}];
  const reads:number[]=[];
  const fake=spyOn(tmdb,'getTmdb').mockResolvedValue(new TmdbAdapter(async path=>{
    const id=Number(path.match(/tv\/(\d+)/)?.[1]);
    reads.push(id);
    return {id,name:'Show '+id,seasons:[1,2].map(season_number=>({id:id+season_number,season_number})),
      'season/1':{season_number:1,episodes:[tmdbEpisode(1,1,id)]},'season/1/credits':{cast:[]},
      'season/2':{season_number:2,episodes:[tmdbEpisode(1,2,id)]},'season/2/credits':{cast:[]}};
  },'en-US','GB',crypto.randomUUID()));
  try {
    const resolve=createTraktResolver();
    await resolve.prepare(records);
    const items=await Promise.all(records.map(resolve));
    expect(items.map(row=>row?.kind)).toEqual(['episode','episode','episode','show']);
    expect(items[0]!.id).toBe(items[2]!.id);
    const children=await db.select().from(s.episodes).where(inArray(s.episodes.mediaId,items.map(r=>r!.id)));
    expect(new Set(children.map(row=>row.showId)).size).toBe(2);
    const roots=[...children.map(row=>row.showId),items[3]!.id];
    expect(await db.select().from(s.seasons).where(inArray(s.seasons.showId,roots))).toHaveLength(6);
    expect(await db.select().from(s.episodes).where(inArray(s.episodes.showId,roots))).toHaveLength(6);
    expect(reads).toHaveLength(3);
    const added = episode(1,2,9892010);
    await resolve.prepare([added]);
    expect((await resolve(added))?.title).toBe('Canonical 1');
    expect(reads).toHaveLength(3);
    const snapshots=await db.select().from(s.metadataSnapshots).where(inArray(s.metadataSnapshots.mediaId,roots));
    expect(snapshots.every(r=>r.raw.detailLoaded && r.branchHash && r.branchHash!==r.contentHash)).toBe(true);
    const count=reads.length;
    await resolve.prepare(records);
    expect((await Promise.all(records.map(resolve))).map(row=>row!.id)).toEqual(items.map(r=>r!.id));
    expect(reads).toHaveLength(count);
  } finally { fake.mockRestore(); }
});

run('a series exceeding the lock budget still inserts whole seasons in bounded transactions',async()=>{
  const db=getDb(), id=9950000;
  const adapter=new TmdbAdapter(async()=>{
    const data:Record<string,unknown>={id,name:'Long series',seasons:[1,2].map(n=>({id:id+n,season_number:n}))};
    for (const n of [1,2]) {
      data['season/'+n]={season_number:n,episodes:Array.from({length:1000},(_,i)=>({
        id:id+n*1000+i,name:'Episode '+(i+1),season_number:n,episode_number:i+1,
      }))};
      data['season/'+n+'/credits']={cast:[]};
    }
    return data;
  },'en-US','GB',crypto.randomUUID());
  const transactions=spyOn(db,'transaction');
  try {
    const root=await importTmdbTitle(adapter,'show',String(id),{includeRecommendations:false});
    const items=await db.select({season:s.episodes.seasonId}).from(s.episodes).where(eq(s.episodes.showId,root.id));
    expect(items).toHaveLength(2000);
    expect(new Set(items.map(item=>item.season)).size).toBe(2);
    expect(transactions.mock.calls.length).toBeLessThan(20);
  } finally { transactions.mockRestore(); }
});

run('one late episode imports the full parent and a refresh discovers unrelated seasons without changing tracking',async()=>{
  const db=getDb(), id=9918000;
  const item=episode(1,12,id);
  const paths:string[]=[];
  let count=12, fail=true;
  const fake=spyOn(tmdb,'getTmdb').mockResolvedValue(new TmdbAdapter(async path=>{
    const url=new URL(path,'https://fixture.invalid');
    paths.push(url.pathname);
    if (url.pathname!=='/3/tv/'+id) throw new Error('Expected parent requests only');
    const keys=url.searchParams.get('append_to_response')!.split(',');
    expect(keys.length).toBeLessThanOrEqual(20);
    if (fail && keys.includes('season/12')) throw new ProviderHttpError(503);
    const seasons=Array.from({length:count+1},(_,season_number)=>({id:id+season_number,season_number}));
    const data:Record<string,unknown>={id,name:'Full series',seasons};
    for(const {season_number:n} of seasons){
      if (!keys.includes('season/'+n)) continue;
      data['season/'+n]={season_number:n,episodes:[tmdbEpisode(1,n,id)]};
      data['season/'+n+'/credits']={cast:[]};
    }
    return data;
  },'en-US','GB',crypto.randomUUID()));
  try {
    const resolve=createTraktResolver();
    await expect(resolve.prepare([item])).rejects.toMatchObject({status:503});
    expect(await db.select().from(s.externalIds).where(eq(s.externalIds.externalId,String(id)))).toHaveLength(0);
    fail=false;
    paths.length=0;
    await resolve.prepare([item]);
    const saved=await resolve(item);
    const [placement]=await db.select().from(s.episodes).where(eq(s.episodes.mediaId,saved!.id));
    const inventory=()=>db.select().from(s.episodes).where(eq(s.episodes.showId,placement.showId));
    expect(paths).toHaveLength(2);
    const before=await inventory();
    expect(before).toHaveLength(13);
    expect(before.filter(e=>e.isSpecial)).toHaveLength(1);
    expect(placement.seasonNumber).toBe(12);
    count++;
    await refreshMedia(placement.showId,'GB',false);
    expect(paths).toHaveLength(4);
    const after=await inventory();
    expect(after).toHaveLength(14);
    expect(after.find(e=>e.seasonNumber===13)).toBeDefined();
    expect(after.find(e=>e.seasonNumber===12)?.mediaId).toBe(saved!.id);
    const ids=after.map(e=>e.mediaId);
    const aliases=await db.select().from(s.externalIds).where(inArray(s.externalIds.mediaId,ids));
    expect(aliases.filter(row=>row.provider==='trakt').map(row=>row.mediaId)).toEqual([saved!.id]);
    expect(await db.select().from(s.trackingState).where(inArray(s.trackingState.mediaId,ids))).toHaveLength(0);
  } finally { fake.mockRestore(); }
});
