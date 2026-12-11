import {beforeAll,afterAll,test,expect} from 'bun:test';
import {getDb,closeDb} from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import {getConfig} from '../src/lib/server/config';
import {createGame} from '../src/lib/core/games/service.server';
import {linkGameVariant} from '../src/lib/core/games/groups.server';
import {workCards,workCardsById} from '../src/lib/collection/query.server';
import {recentLibraryData} from '../src/lib/server/queries/recent-library';
import {eq,inArray} from 'drizzle-orm';
const run=process.env.COAST_DB_TEST==='1'?test:test.skip;
const owner=crypto.randomUUID(),instance=crypto.randomUUID(),connection=crypto.randomUUID(),ids:string[]=[];
beforeAll(async()=>{
 if(process.env.COAST_DB_TEST!=='1')return;
 const db=getDb(),config=await getConfig();
 await db.insert(s.systemSettings).values({key:'coast',value:{...config,experimentalGaming:true}}).onConflictDoUpdate({target:s.systemSettings.key,set:{value:{...config,experimentalGaming:true}}});
 await db.insert(s.users).values({id:owner,username:`shelf-${owner}`});
 await db.insert(s.providerInstances).values({id:instance,provider:'steam',name:'Fixture Steam',baseUrl:'https://api.steampowered.com'});
 await db.insert(s.providerConnections).values({id:connection,userId:owner,instanceId:instance,status:'connected',externalUserId:'fixture'});
 for(let index=0;index<4;index++){
  const game=await createGame({title:`Shelf fixture ${index} ${owner}`});ids.push(game.id);
  const [item]=await db.insert(s.providerItems).values({instanceId:instance,externalId:`item-${index}`,mediaId:game.id,kind:'game',snapshot:{addedAt:`2026-01-0${index+1}T12:00:00Z`}}).returning();
  await db.insert(s.availability).values({userId:owner,connectionId:connection,mediaId:game.id,providerItemId:item.id,state:'available'});
 }
 await db.transaction(async tx=>{await linkGameVariant(tx,ids[1],ids[0],'edition','fixture');await linkGameVariant(tx,ids[2],ids[0],'port','fixture');});
});
afterAll(async()=>{if(process.env.COAST_DB_TEST!=='1')return;const db=getDb();await db.delete(s.users).where(eq(s.users.id,owner));await db.delete(s.providerInstances).where(eq(s.providerInstances.id,instance));await db.delete(s.works).where(inArray(s.works.id,ids));await closeDb();});
run('ordinary shelf cards collapse canonical editions while concrete lookup identities remain available',async()=>{
 const cards=await workCards(owner,owner,[ids[1],ids[3],ids[0],ids[2]]);
 expect(cards.map(card=>card.id)).toEqual([ids[0],ids[3]]);
 expect([...await workCardsById(owner,owner,ids)].map(([id,card])=>[id,card.id])).toEqual([[ids[0],ids[0]],[ids[1],ids[0]],[ids[2],ids[0]],[ids[3],ids[3]]]);
});
run('Recently added counts and orders game groups before paging, using Steam added dates',async()=>{
 const page=await recentLibraryData(owner,{kind:'all',action:'play',preview:true});
 expect(page.total).toBe(2);expect(page.items.map(item=>item.id)).toEqual([ids[3],ids[0]]);
 expect(new Set(page.items.map(item=>'href' in item?item.href:item.id)).size).toBe(page.items.length);
});
