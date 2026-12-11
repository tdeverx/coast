import {beforeAll,afterAll,describe,test,expect} from 'bun:test';
import {inArray} from 'drizzle-orm';
import {getDb,closeDb} from '../src/lib/server/db';
import {getConfig} from '../src/lib/server/config';
import {users,games,systemSettings,gameAccountState,gameAchievements,gameAchievementStates,gamePlaythroughs,syncAccounts,listItems} from '../src/lib/server/db/schema';
import {createGame,createPlaythrough,logGameSession,playthroughDetails} from '../src/lib/core/games/service.server';
import {linkGameVariant} from '../src/lib/core/games/groups.server';
import {createList,addListItem,getList,getLists,removeListItem,moveListItem,reorderList} from '../src/lib/core/lists/service.server';
import {listsData} from '../src/lib/server/queries/lists';
const suite=process.env.TEST_DATABASE_URL?describe:describe.skip;
suite('game grouping preserves normal-list uniqueness',()=>{
 const owners=[crypto.randomUUID(),crypto.randomUUID()],ids:string[]=[];
 let base:string,first:string,second:string,a:string,b:string,c:string;
 const saved:{owner:string;id:string;playlist:boolean;entries:Awaited<ReturnType<typeof getList>>['items']}[]=[];
 let play:string;
 let ownership:Awaited<ReturnType<typeof snapshot>>;
 async function snapshot(){return {
  accounts:await getDb().select().from(gameAccountState),
  achievements:await getDb().select().from(gameAchievements),
  unlocks:await getDb().select().from(gameAchievementStates),
  plays:await getDb().select().from(gamePlaythroughs),
 };}
 beforeAll(async()=>{
  await closeDb();process.env.DATABASE_URL=process.env.TEST_DATABASE_URL;
  const config=await getConfig();await getDb().insert(systemSettings).values({key:'coast',value:{...config,experimentalGaming:true}}).onConflictDoUpdate({target:systemSettings.key,set:{value:{...config,experimentalGaming:true}}});
  await getDb().insert(users).values(owners.map(id=>({id,username:`group-list-${id}`,passwordHash:'fixture'})));
  for(const title of ['Base','First edition','Second edition','Unrelated A','Unrelated B','Unrelated C'])ids.push((await createGame({title,identities:[{provider:'fixture',externalId:crypto.randomUUID()}]})).id);
  [base,first,second,a,b,c]=ids;
  for(const [owner,playlist,works] of [[owners[0],false,[a,first,b,base,second,c]],[owners[0],false,[second,b,first]],[owners[1],false,[base,a,first,c,second]],[owners[0],true,[a,first,first,b,base,c,second]]] as const){
   const list=await createList(owner,{name:`List ${saved.length}`,playlist});
   for(const id of works)await addListItem(owner,list.id,id);
   saved.push({owner,id:list.id,playlist,entries:(await getList(owner,list.id)).items});
  }
  // Provider ownership and personal progress must remain attached to the concrete edition.
  const [account]=await getDb().insert(syncAccounts).values({userId:owners[0],provider:'steam',serverIdentity:'steam',externalUserId:'fixture'}).returning();
  await getDb().insert(gameAccountState).values({accountId:account.id,gameId:first,appId:'12345',owned:true,minutesPlayed:85});
  const [achievement]=await getDb().insert(gameAchievements).values({gameId:first,provider:'steam',appId:'12345',externalId:'fixture',name:'Fixture achievement'}).returning();
  await getDb().insert(gameAchievementStates).values({userId:owners[0],achievementId:achievement.id,unlocked:true,unlockedAt:new Date('2020-01-01')});
  play=(await createPlaythrough(owners[0],first,{status:'in-progress'})).id;
  await logGameSession(owners[0],play,{id:crypto.randomUUID(),minutesPlayed:25,playedAt:'2020-01-01T12:00:00.000Z'});
  ownership=await snapshot();
 });
 afterAll(async()=>{await getDb().delete(users).where(inArray(users.id,owners));await getDb().delete(games).where(inArray(games.id,ids));await closeDb();});
 test('multiple editions keep the first normal-list occurrence and preserve playlist repeats',async()=>{
  await getDb().transaction(tx=>linkGameVariant(tx,first,base,'edition','fixture'));
  await getDb().transaction(tx=>linkGameVariant(tx,second,base,'edition','fixture'));
  const family=new Set([base,first,second]);
  for(const list of saved){
   let found=false;
   const expected=list.entries.filter(entry=>{if(!family.has(entry.item.id))return true;if(list.playlist)return true;if(found)return false;found=true;return true;});
   const actual=(await getList(list.owner,list.id)).items;
   expect(actual.map(entry=>entry.entryId)).toEqual(expected.map(entry=>entry.entryId));
   expect(actual.map(entry=>entry.item.id)).toEqual(expected.map(entry=>family.has(entry.item.id)?base:entry.item.id));
   expect(actual.map(entry=>entry.addedAt)).toEqual(expected.map(entry=>entry.addedAt));
   expect(actual.map(entry=>entry.position)).toEqual(actual.map((_,index)=>index));
   expect((await getLists(list.owner)).find(row=>row.id===list.id)?.itemCount).toBe(expected.length);
   const display=await listsData(list.owner,{view:list.id,category:'game'});
   expect(display.items.map(entry=>entry.entryId)).toEqual(expected.map(entry=>entry.entryId));
  }
  expect(await snapshot()).toEqual(ownership);
  expect((await playthroughDetails(owners[0],play)).minutesPlayed).toBe(25);
  await expect(playthroughDetails(owners[1],play)).rejects.toThrow('not found');
  expect((await getDb().select().from(games).where(inArray(games.id,ids))).map(row=>row.id).sort()).toEqual([...ids].sort());
 });
 test('repeated grouping is idempotent; normal add/remove/undo/reorder still work',async()=>{
  const before=await getDb().select().from(listItems).orderBy(listItems.listId,listItems.position,listItems.id);
  await getDb().transaction(tx=>linkGameVariant(tx,first,base,'edition','fixture'));
  await getDb().transaction(tx=>linkGameVariant(tx,second,base,'edition','fixture'));
  expect(await getDb().select().from(listItems).orderBy(listItems.listId,listItems.position,listItems.id)).toEqual(before);
  const list=saved[0],original=(await getList(list.owner,list.id)).items,kept=original.find(entry=>entry.item.id===base)!;
  expect(await addListItem(list.owner,list.id,second)).toEqual({added:false,entryId:kept.entryId});
  await removeListItem(list.owner,list.id,kept.entryId);
  expect((await getList(list.owner,list.id)).items.map(entry=>entry.item.id)).toEqual([a,b,c]);
  // This is the same restorePosition operation used by the menu's Undo action.
  const restored=await addListItem(list.owner,list.id,first,kept.position);
  expect(restored.added).toBe(true);
  expect((await getList(list.owner,list.id)).items.map(entry=>entry.item.id)).toEqual(original.map(entry=>entry.item.id));
  expect(await addListItem(list.owner,list.id,base)).toEqual({added:false,entryId:restored.entryId});
  await moveListItem(list.owner,list.id,{entryId:restored.entryId,direction:1});
  expect((await getList(list.owner,list.id)).items.map(entry=>entry.item.id)).toEqual([a,b,base,c]);
  const order=(await getList(list.owner,list.id)).items.map(entry=>entry.entryId).reverse();
  await reorderList(list.owner,list.id,order);
  expect((await getList(list.owner,list.id)).items.map(entry=>entry.entryId)).toEqual(order);
  await expect(removeListItem(owners[1],list.id,restored.entryId)).rejects.toThrow('not found');
  expect((await getList(saved[2].owner,saved[2].id)).items.map(entry=>entry.item.id)).toEqual([base,a,c]);
  expect((await getList(saved[3].owner,saved[3].id)).items.map(entry=>entry.item.id)).toEqual([a,base,base,b,base,c,base]);
 });
});
