import { sql, eq } from 'drizzle-orm';
import { type Database } from '#lib/server/db/index.js';
import { gameVariants } from '#lib/server/db/schema.js';
import { enqueueCollectionProjectionInTransaction } from '#lib/sync/changes.server.js';
type Tx=Parameters<Parameters<Database['transaction']>[0]>[0];
export type GameVariantKind='edition'|'port'|'playtest';
export async function sharedGameId(tx:Tx,id:string){
 // Other media do not participate in this graph and must not wait for it.
 const game=await tx.execute(sql`select pg_advisory_xact_lock_shared(73001621)
  where exists(select 1 from games where id=${id}::uuid)`);
 if(!game.length)return id;
 const [row]=await tx.execute<{id:string}>(sql`select coast_game_root(${id}::uuid) as id`);
 return row.id;
}
/** Serialize graph updates before moving shared state; never merge concrete histories. */
export async function linkGameVariant(tx:Tx,gameId:string,parentId:string,kind:GameVariantKind,provider:string){
 await tx.execute(sql`select pg_advisory_xact_lock(73001621)`);
 if(gameId===parentId)return false;
 const [child]=await tx.execute<{type:string|null}>(sql`select catalogue_facts->>'gameType' as type from games where id=${gameId}::uuid`);
 if(!child||/remake|remaster|dlc|expansion|bundle/i.test(child.type??''))return false;
 const [cycle]=await tx.execute<{invalid:boolean}>(sql`with recursive chain(id,path) as (
  select ${parentId}::uuid,array[${parentId}::uuid]
  union all select v.parent_id,c.path||v.parent_id from chain c join game_variants v on v.game_id=c.id
  where v.kind is not null and not v.parent_id=any(c.path) and cardinality(c.path)<32
 ) select bool_or(id=${gameId}::uuid or cardinality(path)>=32) as invalid from chain`);
 if(cycle.invalid)return false;
 const [existing]=await tx.select().from(gameVariants).where(eq(gameVariants.gameId,gameId));
 if(existing?.kind && (existing.parentId!==parentId||existing.kind!==kind))return false;
 if(existing?.kind)return true;
 await tx.insert(gameVariants).values({gameId,parentId,provider,kind}).onConflictDoUpdate({target:gameVariants.gameId,set:{parentId,kind,provider,updatedAt:new Date()}});
 const root=await sharedGameId(tx,parentId);
 await tx.execute(sql`update games set group_root_id=${root}::uuid where id=${gameId}::uuid or group_root_id=${gameId}::uuid`);
 const members=sql`select id from games where id=${root}::uuid or group_root_id=${root}::uuid`;
 const affected=await tx.execute<{user_id:string}>(sql`select distinct user_id from tracking_state where media_id in (${members}) union select user_id from ratings where media_id in (${members}) union select l.user_id from list_items li join lists l on l.id=li.list_id where li.media_id in (${members}) union select user_id from up_next where media_id in (${members})`);
 // Use the same per-member lock as relationship/rating commands.
 for(const user of [...affected].sort((a,b)=>a.user_id.localeCompare(b.user_id)))await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${user.user_id},0))`);
 await tx.execute(sql`insert into tracking_state(user_id,media_id,collected,watchlist,favourite,updated_at)
  select user_id,${root}::uuid,bool_or(collected),bool_or(watchlist),bool_or(favourite),max(updated_at)
  from tracking_state where media_id in (${members}) group by user_id
  on conflict(user_id,media_id) do update set collected=excluded.collected,watchlist=excluded.watchlist,favourite=excluded.favourite,updated_at=excluded.updated_at`);
 await tx.execute(sql`update tracking_state set collected=false,watchlist=false,favourite=false where media_id in (${members}) and media_id<>${root}::uuid`);
 await tx.execute(sql`update tracking_events set media_id=${root}::uuid where media_id in (${members}) and media_id<>${root}::uuid and action in ('collect','watchlist','favourite')`);
 await tx.execute(sql`insert into ratings(user_id,media_id,value,source,updated_at)
  select distinct on(user_id) user_id,${root}::uuid,value,source,updated_at from ratings where media_id in (${members})
  order by user_id,updated_at desc,(media_id=${root}::uuid) desc,media_id
  on conflict(user_id,media_id) do update set value=excluded.value,source=excluded.source,updated_at=excluded.updated_at`);
 await tx.execute(sql`delete from ratings where media_id in (${members}) and media_id<>${root}::uuid`);
 await tx.execute(sql`update list_items set media_id=${root}::uuid where media_id in (${members}) and media_id<>${root}::uuid`);
 // Normal lists contain a title once; playlists deliberately retain repeated entries.
 // Keep the first occurrence in the established list order, including its ID/date.
 const removed=await tx.execute<{list_id:string}>(sql`with ranked as (
  select li.id,row_number() over(partition by li.list_id order by li.position,li.added_at,li.id) as rank
  from list_items li join lists l on l.id=li.list_id where li.media_id=${root}::uuid and not l.playlist
 ) delete from list_items target using ranked where target.id=ranked.id and ranked.rank>1 returning target.list_id`);
 const compact=[...new Set(Array.from(removed,row=>row.list_id))];
 if(compact.length){
  const affectedLists=sql.join(compact.map(id=>sql`${id}::uuid`),sql`,`);
  await tx.execute(sql`with positions as (
   select id,(row_number() over(partition by list_id order by position,added_at,id)-1)::int as position
   from list_items where list_id in (${affectedLists})
  ) update list_items target set position=positions.position from positions where target.id=positions.id and target.position is distinct from positions.position`);
  await tx.execute(sql`update lists set updated_at=now() where id in (${affectedLists})`);
 }

 await tx.execute(sql`insert into up_next(user_id,media_id,created_at) select user_id,${root}::uuid,min(created_at) from up_next where media_id in (${members}) group by user_id on conflict(user_id,media_id) do nothing`);
 await tx.execute(sql`delete from up_next where media_id in (${members}) and media_id<>${root}::uuid`);
 for(const user of affected)await enqueueCollectionProjectionInTransaction(tx,user.user_id);
 return true;
}
