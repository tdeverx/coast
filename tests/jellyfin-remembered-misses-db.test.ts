import {afterAll,expect,spyOn,test} from 'bun:test';
import {eq} from 'drizzle-orm';
import {closeDb,getDb} from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import {JellyfinAdapter} from '../src/lib/providers/jellyfin/adapter.server';
import {TmdbAdapter} from '../src/lib/providers/tmdb/adapter.server';
import * as tmdbConnection from '../src/lib/providers/tmdb/connection.server';
import {importTmdbTitle} from '../src/lib/catalogue/service.server';
import {scanJellyfinLibrary,syncJellyfinChanges,syncJellyfinUser} from '../src/lib/sync/jellyfin.server';

const run=process.env.COAST_DB_TEST==='1'?test:test.skip;
afterAll(()=>closeDb());

run('changed items and full scans share what TMDB could not match, until the item itself changes',async()=>{
  const show=880100,count=8,episodeId=(n:number)=>show*100+n,db=getDb();
  const season={id:show*10,name:'Season 1',season_number:1,air_date:'2020-01-01',
    episodes:Array.from({length:count},(_,i)=>({id:episodeId(i+1),name:`TMDB ${i+1}`,season_number:1,episode_number:i+1,air_date:'2020-01-01'}))};
  const asked:string[]=[];
  const tmdb=new TmdbAdapter(async path=>{
    const url=new URL(path,'https://fixture.invalid');
    if(url.pathname.startsWith('/3/find/')){
      const id=url.pathname.split('/').at(-1)!;
      asked.push(id);
      return {movie_results:[],tv_results:[],tv_episode_results:id==='7001'?[{...season.episodes[0],show_id:show}]:[]};
    }
    if(url.pathname===`/3/tv/${show}/season/1`)return season;
    if(url.pathname!==`/3/tv/${show}`)throw new Error('Unexpected TMDB path: '+path);
    return {id:show,name:'Show',first_air_date:'2020-01-01',seasons:[{id:season.id,name:season.name,season_number:1,episode_count:count}],
      'season/1':season,'season/1/credits':{cast:[],crew:[]}};
  });
  const connected=spyOn(tmdbConnection,'getTmdb').mockResolvedValue(tmdb);
  try{
    await importTmdbTitle(tmdb,'show',String(show),{includeRecommendations:false});
    const [user]=await db.insert(s.users).values({username:'misses-'+crypto.randomUUID(),role:'admin'}).returning();
    const [instance]=await db.insert(s.providerInstances).values({provider:'jellyfin',name:'Library',baseUrl:'https://fixture.invalid',serverIdentity:'server'}).returning();
    const [connection]=await db.insert(s.providerConnections).values({userId:user.id,instanceId:instance.id,externalUserId:'member',
      credentials:'unused',settings:{importPlayback:true},status:'connected'}).returning();
    const hex=(n:number)=>n.toString(16).padStart(32,'0');
    const userData={Played:false,IsFavorite:false,PlaybackPositionTicks:0,PlayCount:0};
    // The show stands on the same page as its episodes.
    const items=[{Id:hex(show),Type:'Series',Name:'Show',ProviderIds:{Tmdb:String(show)} as Record<string,string>,UserData:userData},
      ...Array.from({length:count},(_,i)=>({Id:hex(episodeId(i+1)),Type:'Episode',Name:`Local ${i+1}`,SeriesId:hex(show),ParentIndexNumber:1,IndexNumber:i+1,
        ProviderIds:{Tvdb:String(6001+i)} as Record<string,string>,UserData:userData}))];
    const adapter=new JellyfinAdapter(async path=>{
      const url=new URL(path,'https://fixture.invalid'),query=url.searchParams;
      if(url.pathname==='/System/Info/Public')return {Id:'server',ServerName:'Library',ProductName:'Jellyfin Server',Version:'10.11.0'};
      if(url.pathname==='/Users/Me')return {Id:'member',ServerId:'server',Policy:{MaxParentalRating:1}};
      if(url.pathname!=='/Items')throw new Error('Unexpected Jellyfin path: '+path);
      const ids=query.get('ids')?.split(','),kinds=query.get('includeItemTypes')?.split(',');
      const found=items.filter(item=>(!ids||ids.includes(item.Id))&&(!kinds||kinds.includes(item.Type)));
      const start=Number(query.get('startIndex')??0);
      return {Items:found.slice(start,start+Number(query.get('limit')??100)),StartIndex:start,TotalRecordCount:found.length};
    },'member','unused');
    const context={adapter,connection,instance},episodes=items.slice(1).map(item=>item.Id);
    const change=(scope:'library'|'user',video:string[])=>syncJellyfinChanges(user.id,connection.id,scope,{video,music:[]},context);
    const issues=()=>db.select().from(s.jellyfinCatalogueIssues).where(eq(s.jellyfinCatalogueIssues.instanceId,instance.id));

    // The first scan links the show, the second one can keep its misses.
    await scanJellyfinLibrary(user.id,connection.id,true,undefined,context);
    await scanJellyfinLibrary(user.id,connection.id,true,undefined,context);
    const kept=await issues();
    expect(kept).toHaveLength(count);
    expect(kept.every(row=>row.reason==='episode-identity'&&row.retryAt!==null)).toBe(true);

    asked.length=0;
    for(const scope of ['library','user'] as const){
      await change(scope,episodes);
      await change(scope,[items[0].Id,...episodes]);
      await change(scope,[episodes[3]]);
    }
    await syncJellyfinUser(user.id,connection.id,undefined,context);
    await scanJellyfinLibrary(user.id,connection.id,true,undefined,context);
    expect(asked).toEqual([]);
    expect((await issues()).map(row=>row.retryAt?.getTime()).sort()).toEqual(kept.map(row=>row.retryAt?.getTime()).sort());

    // A corrected identity is tried at once, and only that one.
    items[1].ProviderIds={Tvdb:'7001'};
    await change('user',episodes);
    expect(asked).toEqual(['7001']);
    // It is linked now. What is left is the note that its title differs.
    expect((await issues()).find(row=>row.externalId===episodes[0])).toMatchObject({reason:'episode-title',tmdbTitle:'TMDB 1'});
    expect((await issues()).filter(row=>row.reason==='episode-identity')).toHaveLength(count-1);
    const [linked]=await db.select().from(s.providerItems).where(eq(s.providerItems.externalId,episodes[0]));
    expect(linked.kind).toBe('episode');

    // Linking it wrote its season, so the others are asked once more. After its day a miss is asked again.
    await change('user',episodes);
    asked.length=0;
    await change('user',episodes);
    expect(asked).toEqual([]);
    await db.update(s.jellyfinCatalogueIssues).set({retryAt:new Date(0)}).where(eq(s.jellyfinCatalogueIssues.externalId,episodes[3]));
    await change('user',episodes);
    expect(asked).toEqual(['6004']);

    // One that was linked and no longer fits is taken away once. No later scan or account asks for it again that day.
    items[1].ProviderIds={Tvdb:'6001'};
    const state=async()=>(await db.select().from(s.availability).where(eq(s.availability.providerItemId,linked.id))).map(row=>row.state);
    await change('user',episodes); await change('user',episodes);
    expect(asked).toContain('6001');
    const lost=(await issues()).find(row=>row.externalId===episodes[0])!;
    expect(lost).toMatchObject({reason:'episode-identity'}); expect(lost.retryAt).not.toBeNull();
    expect((await state()).every(value=>value==='unavailable')).toBe(true);
    asked.length=0;
    await change('user',episodes); await change('library',episodes);
    await syncJellyfinUser(user.id,connection.id,undefined,context);
    await scanJellyfinLibrary(user.id,connection.id,true,undefined,context);
    expect(asked).toEqual([]);
    expect((await state()).every(value=>value==='unavailable')).toBe(true);
    items[1].ProviderIds={Tvdb:'7001'};
    await change('user',episodes);
    expect(asked).toEqual(['7001']);
    expect(await state()).toContain('available');
  }finally{connected.mockRestore();}
},60_000);
