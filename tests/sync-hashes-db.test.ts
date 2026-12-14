import { expect, test } from 'bun:test';
import { and, eq, sql } from 'drizzle-orm';
import { getDb } from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import { importTmdbTitle } from '../src/lib/catalogue/service.server';
import { TmdbAdapter } from '../src/lib/providers/tmdb/adapter.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;

async function series(id: number, changeAll = false) {
  const db = getDb();
  let edit = false;
  const adapter = new TmdbAdapter(async path => {
    const season = Number(path.match(/\/season\/(\d+)/)?.[1]);
    if (!season) return { id, name: 'Series', seasons: [1, 2].map(season_number => ({id:id+season_number, season_number})) };
    return { id:id+season, season_number:season, episodes:[1, 2].map(n => ({
      id:id+10*season+n, season_number:season, episode_number:n,
      name:edit && season===1 && (changeAll || n===2) ? 'Updated' : 'Original',
    })) };
  });
  const refresh = () => importTmdbTitle(adapter, 'show', String(id), {includeRecommendations:false});
  const root = await refresh();
  const episodes = await db.select().from(s.episodes).where(eq(s.episodes.showId,root.id))
    .orderBy(s.episodes.seasonNumber,s.episodes.episodeNumber);
  const snapshot = async (mediaId:string) => (await db.select().from(s.metadataSnapshots)
    .where(and(eq(s.metadataSnapshots.mediaId,mediaId),eq(s.metadataSnapshots.provider,'tmdb'))))[0];
  return {db,root,episodes,refresh,snapshot,edit(){ edit=true; }};
}

run('TMDB updates only changed episode content and propagates the digest to its season and show',async()=>{
  const {root,episodes,refresh,snapshot,edit} = await series(9910001);
  const [a,b,c]=episodes;
  const before = await snapshot(root.id), first = await snapshot(a.seasonId!), second = await snapshot(c.seasonId!);
  const original = await snapshot(a.mediaId);
  expect(before.branchHash).toBeTruthy();
  expect(first.branchHash).not.toBe(first.contentHash);
  await refresh();
  expect((await snapshot(root.id)).branchHash).toBe(before.branchHash);
  expect((await snapshot(a.seasonId!)).updatedAt).toEqual(first.updatedAt);
  expect((await snapshot(a.mediaId)).updatedAt).toEqual(original.updatedAt);
  edit();
  await refresh();
  expect((await snapshot(b.mediaId)).title).toBe('Updated');
  expect((await snapshot(a.mediaId)).updatedAt).toEqual(original.updatedAt);
  expect((await snapshot(a.seasonId!)).branchHash).not.toBe(first.branchHash);
  expect((await snapshot(c.seasonId!)).branchHash).toBe(second.branchHash);
  expect((await snapshot(c.seasonId!)).updatedAt).toEqual(second.updatedAt);
  expect((await snapshot(root.id)).contentHash).toBe(before.contentHash);
  expect((await snapshot(root.id)).branchHash).not.toBe(before.branchHash);
});

run('a group of changed episodes shares one refresh and retains its identities and parent hashes',async()=>{
  const {db,episodes,root,snapshot,refresh,edit}=await series(9911001,true);
  const [a,b,c]=episodes;
  const before=await snapshot(root.id);
  const sibling=await snapshot(c.mediaId);
  edit();
  await refresh();
  const changed=await db.execute<{writes:number; titles:number}>(sql`
    select count(distinct xmin::text)::int as writes, count(*)::int as titles from metadata_snapshots
    where media_id in (${a.mediaId},${b.mediaId}) and provider='tmdb' and title='Updated'`);
  expect(changed[0]).toEqual({writes:1,titles:2});
  expect(await snapshot(c.mediaId)).toEqual(sibling);
  const after=await snapshot(root.id);
  expect(after.branchHash).not.toBe(before.branchHash);
  await refresh();
  expect((await snapshot(root.id)).branchHash).toBe(after.branchHash);
});

run('private changes propagate up one branch, survive rebuilds and leave other profiles and shared data alone',async()=>{
  const {db,episodes,root,snapshot}=await series(9920001);
  const [a,b,c]=episodes;
  const [owner,other]=await db.insert(s.users).values([{username:'hash-owner'},{username:'hash-other'}]).returning();
  const userId=owner.id;
  const hash=async(category:string, id=userId)=>(await db.execute<{digest:string}>(sql`
    select coast_tracking_hash(${id}::uuid,${category}) as digest`))[0].digest;
  const empty=await hash('history');
  const shared=(await snapshot(root.id)).branchHash;
  const before=await hash('history',other.id);
  const events=await db.insert(s.trackingEvents).values([a,a,b,c].map(x=>({userId,mediaId:x.mediaId,action:'watch' as const}))).returning();
  const initial=await hash('history');
  expect(initial).not.toBe(empty);
  const read=()=>db.select().from(s.trackingHashes).where(and(eq(s.trackingHashes.userId,userId),eq(s.trackingHashes.category,'history')));
  const nodes=await read();
  await db.delete(s.trackingEvents).where(eq(s.trackingEvents.id,events[0].id));
  const next=await hash('history');
  expect(next).not.toBe(initial);
  const updated=await read();
  expect(nodes.filter(x=>updated.find(y=>y.level===x.level && y.node===x.node)?.digest!==x.digest)
    .map(x=>x.node).sort()).toEqual([a.mediaId,a.seasonId!,root.id,userId].sort());
  await db.delete(s.trackingHashes).where(eq(s.trackingHashes.userId,userId));
  expect(await hash('history')).toBe(next);
  await db.delete(s.trackingEvents).where(eq(s.trackingEvents.userId,userId));
  expect(await hash('history')).toBe(empty);
  expect(await hash('history',other.id)).toBe(before);
  expect((await snapshot(root.id)).branchHash).toBe(shared);
  const [list]=await db.insert(s.lists).values({userId,name:'Order'}).returning();
  const blank=await hash('lists');
  const [entry]=await db.insert(s.listItems).values([a,b].map((episode,position)=>({mediaId:episode.mediaId,listId:list.id,position}))).returning();
  const original=await hash('lists');
  expect(original).not.toBe(blank);
  await db.update(s.listItems).set({position:3}).where(eq(s.listItems.id,entry.id));
  expect(await hash('lists')).not.toBe(original);
  await db.delete(s.listItems).where(eq(s.listItems.listId,list.id));
  expect(await hash('lists')).toBe(blank);
  await db.delete(s.users).where(eq(s.users.id,userId));
  expect(await read()).toHaveLength(0);
});


run('a moved episode rehashes both seasons and its private tracking branch',async()=>{
  const {db,episodes,root,snapshot}=await series(9930001);
  const [a,,c]=episodes;
  const [owner]=await db.insert(s.users).values({username:'hash-placement'}).returning();
  await db.insert(s.ratings).values({userId:owner.id,mediaId:a.mediaId,value:4,source:'coast'});
  const rating=async()=> (await db.execute<{digest:string}>(sql`
    select coast_tracking_hash(${owner.id}::uuid,'ratings') digest`))[0].digest;
  const before=await rating();
  const shared=(await snapshot(root.id)).branchHash;
  await db.update(s.episodes).set({seasonId:c.seasonId,seasonNumber:2,episodeNumber:4}).where(eq(s.episodes.mediaId,a.mediaId));
  expect(await rating()).not.toBe(before);
  expect((await snapshot(root.id)).branchHash).not.toBe(shared);
  await db.update(s.episodes).set({seasonId:a.seasonId,seasonNumber:1,episodeNumber:1}).where(eq(s.episodes.mediaId,a.mediaId));
  expect(await rating()).toBe(before);
  expect((await snapshot(root.id)).branchHash).toBe(shared);
});

run('resume, collection, watchlist and status fingerprints track their own fields and clear after deletion',async()=>{
  const db=getDb();
  const [user]=await db.insert(s.users).values({username:'hash-fields'}).returning();
  const [movie]=await db.insert(s.media).values({kind:'movie',title:'Branch isolation'}).returning();
  const categories=['progress','collection','watchlist','trackingStatus','history'];
  const hashes=async()=>{
    const result:string[]=[];
    for (const category of categories) {
      const [row]=await db.execute<{digest:string}>(sql`select coast_tracking_hash(${user.id}::uuid,${category}) digest`);
      result.push(row.digest);
    }
    return result;
  };
  const empty=await hashes();
  await db.insert(s.trackingState).values({
    userId:user.id,mediaId:movie.id,positionSeconds:60,durationSeconds:600,collected:true,watchlist:true,paused:true,
  });
  const before=await hashes();
  expect(before.map((hash,index)=>hash!==empty[index])).toEqual([true,true,true,true,false]);
  await db.update(s.trackingState).set({positionSeconds:80}).where(eq(s.trackingState.userId,user.id));
  const after=await hashes();
  expect(after.map((hash,index)=>hash!==before[index])).toEqual([true,false,false,false,false]);
  await db.delete(s.trackingState).where(eq(s.trackingState.userId,user.id));
  expect(await hashes()).toEqual(empty);
});
