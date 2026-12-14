import { expect, test } from 'bun:test';
import { and, eq } from 'drizzle-orm';
import { getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { stagedTraktCategory, stagedTraktLists } from '../src/lib/sync/trakt-staging.server';
import { ingestMetadata } from '../src/lib/catalogue/service.server';
import { TraktAdapter } from '../src/lib/providers/trakt/adapter.server';
import { jobExecution, JobYield } from '../src/lib/server/queue/execution';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
async function fixture(kind = 'trakt.import') {
  const db=getDb(),tag=crypto.randomUUID();
  const [user]=await db.insert(s.users).values({username:`activity-fence-${tag}`}).returning();
  const [instance]=await db.insert(s.providerInstances).values({provider:'trakt',name:tag,baseUrl:'https://activity-fence.fixture.invalid'}).returning();
  const [connection]=await db.insert(s.providerConnections).values({userId:user.id,instanceId:instance.id,externalUserId:tag,
    settings:{traktSync:{import:{collection:true,lists:true},export:{}}},status:'connected'}).returning();
  const [job]=await db.insert(s.outboxActions).values({userId:user.id,connectionId:connection.id,accountGeneration:connection.accountGeneration,
    kind,payload:{},state:'running',attempts:1}).returning();
  const activity={all:'initial',movies:{watched_at:'watched',collected_at:'collected',watchlisted_at:'watchlisted'},
    episodes:{watched_at:'watched',collected_at:'collected',watchlisted_at:'watchlisted'},shows:{watchlisted_at:'watchlisted'},
    seasons:{watchlisted_at:'watchlisted'},watchlist:{updated_at:'watchlisted'},lists:{updated_at:'listed'},collaborations:{updated_at:'collaborated'}};
  const finish=async<T>(work:()=>Promise<T>)=>{
    for(let chunk=0;chunk<30;chunk++){
      try{return await jobExecution.run({id:job.id,userId:user.id,kind,payload:{},attempts:1,purpose:'manual',
        started:performance.now(),checkpoints:0},work);}
      catch(error){if(!(error instanceof JobYield))throw error;}
    }
    throw new Error('Activity fence fixture did not converge.');
  };
  const close=async()=>{
    await db.delete(s.users).where(eq(s.users.id,user.id));
    await db.delete(s.providerInstances).where(eq(s.providerInstances.id,instance.id));
  };
  return {db,user,connection,job,activity,finish,close};
}

run('unrelated watches do not restart collection or custom-list header censuses',async()=>{
  for(const category of ['collection','lists'] as const){
    const f=await fixture(category==='lists'?'trakt.lists-import':'trakt.import');
    try{
      const pages:number[]=[];let applied=0;
      const adapter=new TraktAdapter(async()=>structuredClone(f.activity),'fixture');
      await f.finish(()=>stagedTraktCategory({userId:f.user.id,connectionId:f.connection.id,category,adapter,
        readPage:async page=>{
          pages.push(page);
          f.activity.all='new-watch';f.activity.episodes.watched_at='new-watch';
          return page===1?[{metadata:{fixture:true}}]:[];
        },apply:async()=>{applied++;}}));
      const [stage]=await f.db.select().from(s.traktImportStages).where(eq(s.traktImportStages.actionId,f.job.id));
      expect(stage).toMatchObject({phase:'done',restarts:0});
      expect(pages).toEqual(category==='collection' ? [1,2,-1] : [1,2]);
      expect(applied).toBe(1);
    }finally{await f.close();}
  }
});

run('custom-list members ignore watchlist changes instead of using their internal watchlist category as the fence',async()=>{
  const f=await fixture('trakt.lists-import');
  const saved=await ingestMetadata({provider:'tmdb',externalId:'961001',kind:'movie',title:'List fixture'});
  try{
    let memberReads=0;
    const remote={name:'Custom list',description:'',ids:{trakt:961002,slug:'custom-list'}};
    const adapter=new TraktAdapter(async path=>{
      const url=new URL(path,'https://fixture.invalid');
      if(url.pathname==='/sync/last_activities')return structuredClone(f.activity);
      if(url.searchParams.get('page')==='2')return [];
      if(url.pathname==='/users/me/lists')return [remote];
      if(url.pathname.includes('/lists/961002/items/')){
        memberReads++;
        f.activity.all='watchlist-changed';f.activity.watchlist.updated_at='watchlist-changed';
        return [{movie:{title:saved.title,ids:{trakt:961003}}}];
      }
      throw new Error('Unexpected activity fixture request.');
    },'fixture');
    await f.finish(()=>stagedTraktLists(f.user.id,f.connection.id,adapter,async()=>saved));
    const [list]=await f.db.select().from(s.lists).where(eq(s.lists.userId,f.user.id));
    const members=await f.db.select().from(s.listItems).where(eq(s.listItems.listId,list.id));
    expect(memberReads).toBe(1);expect(members.map(member=>member.mediaId)).toEqual([saved.id]);
  }finally{
    await f.close();await f.db.delete(s.media).where(eq(s.media.id,saved.id));await f.db.delete(s.works).where(eq(s.works.id,saved.id));
  }
});

run('a changed custom-list membership stamp invalidates both member and header coverage before publishing a removal',async()=>{
  const f=await fixture('trakt.lists-import');
  const saved=await ingestMetadata({provider:'tmdb',externalId:'962001',kind:'movie',title:'Removed list fixture'});
  try{
    let memberReads=0;
    const remote={name:'Changing custom list',description:'',ids:{trakt:962002,slug:'changing-list'}};
    const adapter=new TraktAdapter(async path=>{
      const url=new URL(path,'https://fixture.invalid');
      if(url.pathname==='/sync/last_activities')return structuredClone(f.activity);
      if(url.searchParams.get('page')==='2')return [];
      if(url.pathname==='/users/me/lists')return [remote];
      if(url.pathname.includes('/lists/962002/items/')){
        memberReads++;
        if(memberReads===1){f.activity.all='member-removed';f.activity.lists.updated_at='member-removed';return [{movie:{title:saved.title,ids:{trakt:962003}}}];}
        return [];
      }
      throw new Error('Unexpected activity fixture request.');
    },'fixture');
    await f.finish(()=>stagedTraktLists(f.user.id,f.connection.id,adapter,async()=>saved));
    const [list]=await f.db.select().from(s.lists).where(eq(s.lists.userId,f.user.id));
    expect(memberReads).toBe(3);
    expect(await f.db.select().from(s.listItems).where(eq(s.listItems.listId,list.id))).toEqual([]);
    const [stage]=await f.db.select().from(s.traktImportStages).where(and(eq(s.traktImportStages.actionId,f.job.id),eq(s.traktImportStages.category,'lists')));
    expect(stage).toMatchObject({phase:'done',restarts:1});
  }finally{
    await f.close();await f.db.delete(s.media).where(eq(s.media.id,saved.id));await f.db.delete(s.works).where(eq(s.works.id,saved.id));
  }
});

run('a scheduled list edit reads only the changed list and preserves untouched membership IDs and dates', async () => {
  const f = await fixture('trakt.lists-import');
  const titles: Awaited<ReturnType<typeof ingestMetadata>>[] = [];
  for (let i=0; i<4; i++) titles.push(await ingestMetadata({
    provider:'tmdb', externalId:String(963000+i), kind:'movie', title:'Membership '+i, externalIds:{trakt:String(963100+i)},
  }));
  try {
    let stamp='2025-01-01T12:00:00Z', order=[0,1,2];
    const reads: string[] = [], matched: number[] = [];
    const adapter=new TraktAdapter(async path=>{
      const url=new URL(path,'https://fixture.invalid');
      if (url.pathname==='/sync/last_activities') return {all:stamp,lists:{updated_at:stamp},collaborations:{updated_at:'2025-01-01T12:00:00Z'}};
      if (url.searchParams.get('page')==='2') return [];
      if (url.pathname==='/users/me/lists') return [1,2].map(id=>({
        ids:{trakt:id,slug:'test-'+id}, name:'List '+id,
        updated_at:id===1?stamp:'2025-01-01T12:00:00Z',item_count:id===1?order.length:4,
      }));
      const id=url.pathname.split('/')[4];
      reads.push(id);
      // The second list has a real unresolved member. Its header is stable.
      return (id==='1'?order:[0,1,2,4]).map(index=>({movie:{title:'Membership '+index,
        ids:{trakt:963100+index,tmdb:963000+index}}}));
    },'fixture');
    const sync = async (purpose: 'scheduled' | 'manual' = 'scheduled') => {
      const [job]=await f.db.insert(s.outboxActions).values({userId:f.user.id,connectionId:f.connection.id,
        accountGeneration:f.connection.accountGeneration,kind:f.job.kind,payload:{},state:'running',attempts:1}).returning();
      for (let i=0; i<20; i++) {
        try {
          return await jobExecution.run({id:job.id,userId:f.user.id,kind:job.kind,payload:{},attempts:1,
            purpose,started:performance.now(),checkpoints:0},()=>stagedTraktLists(
              f.user.id,f.connection.id,adapter,async row=>{
                const index=row.movie!.ids.trakt-963100;
                matched.push(index);
                return titles[index] ?? null;
              }));
        } catch(error) { if (!(error instanceof JobYield)) throw error; }
      }
      throw new Error('List edit did not converge.');
    };
    await sync();
    const [list]=await f.db.select().from(s.lists).where(and(eq(s.lists.userId,f.user.id),eq(s.lists.externalId,'1')));
    const members=()=>f.db.select().from(s.listItems).where(eq(s.listItems.listId,list.id)).orderBy(s.listItems.position);
    const before=await members();
    expect(reads).toEqual(['1','2']);
    const hint = and(eq(s.syncCheckpoints.connectionId,f.connection.id),eq(s.syncCheckpoints.kind,'trakt-read-v1:lists'));
    const checkpoint = async () => (await f.db.select().from(s.syncCheckpoints).where(hint))[0];
    const first = await checkpoint();
    expect(JSON.parse(first.cursor!).unmatched).toBe(1);
    reads.length=matched.length=0;
    order=[2,0,3]; stamp='2025-01-02T12:00:00Z';
    await sync();
    const after=await members();
    expect(reads).toEqual(['1']);
    expect(after.map(item=>item.mediaId)).toEqual(order.map(index=>titles[index].id));
    expect(after[0]).toEqual({...before[2],position:0});
    expect(after[1]).toEqual({...before[0],position:1});
    expect(matched).toEqual([3]);
    expect((await checkpoint()).updatedAt).toEqual(first.updatedAt);
    expect(JSON.parse((await checkpoint()).cursor!).unmatched).toBe(1);
    reads.length=matched.length=0;
    order=[3,2]; stamp='2025-01-03T12:00:00Z';
    await sync();
    expect(reads).toEqual(['1']);
    expect(matched).toEqual([]);
    expect((await members()).map(item=>item.id)).toEqual([after[2].id,after[0].id]);
    await f.db.update(s.syncCheckpoints).set({updatedAt:new Date(Date.now()-5*3600_000)}).where(hint);
    reads.length=matched.length=0;
    await sync();
    expect(reads).toEqual(['1','2']);
    expect(matched).toContain(4);
    // A forced census visits both lists even with unchanged activity. Exact
    // identities need no rematching, while a new member and a prior miss do.
    reads.length=matched.length=0;
    order=[2,1,3];
    await sync('manual');
    expect(reads).toEqual(['1','2']);
    expect(matched).toEqual([1,4]);
    expect((await members()).map(row=>row.mediaId)).toEqual(order.map(index=>titles[index].id));
  } finally {
    await f.close();
    for (const item of titles) await f.db.delete(s.works).where(eq(s.works.id,item.id));
  }
});
