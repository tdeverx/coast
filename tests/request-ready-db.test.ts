import {afterAll,beforeAll,expect,test} from 'bun:test';
import {eq} from 'drizzle-orm';
import {getDb} from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import * as catalogue from '../src/lib/catalogue/service.server';

const enabled=process.env.COAST_DB_TEST==='1',run=enabled?test:test.skip;
let userId:string,instanceId:string,mediaId:string;
beforeAll(async()=>{
 if(!enabled)return;const db=getDb(),tag=crypto.randomUUID();
 [{id:userId}]=await db.insert(s.users).values({username:`request-ready-${tag}`}).returning();
 [{id:instanceId}]=await db.insert(s.providerInstances).values({provider:'seerr',name:tag,baseUrl:'https://fixture.invalid'}).returning();
 mediaId=(await catalogue.ingestMetadata({provider:'tmdb',externalId:'1992000121',kind:'movie',title:'Request ready fixture'})).id;
});
afterAll(async()=>{
 if(!enabled||!userId)return;const db=getDb();
 await db.delete(s.users).where(eq(s.users.id,userId));await db.delete(s.providerInstances).where(eq(s.providerInstances.id,instanceId));await db.delete(s.works).where(eq(s.works.id,mediaId));
});
const read=async(id:string)=>(await getDb().select({readyAt:s.mediaRequests.readyAt}).from(s.mediaRequests).where(eq(s.mediaRequests.id,id)))[0].readyAt;
const write=(id:string,values:Partial<typeof s.mediaRequests.$inferInsert>)=>getDb().update(s.mediaRequests).set(values).where(eq(s.mediaRequests.id,id));

run('a request is dated when it becomes available, by any writer',async()=>{
 const db=getDb(),before=Date.now()-1000;
 const [request]=await db.insert(s.mediaRequests).values({userId,instanceId,mediaId,state:'pending'}).returning();
 expect(request.readyAt).toBeNull();
 await write(request.id,{state:'processing'});
 expect(await read(request.id)).toBeNull();
 await write(request.id,{state:'available'});
 const ready=await read(request.id);
 expect(ready!.getTime()).toBeGreaterThan(before);
 // Another write that leaves it available keeps the first date.
 await write(request.id,{state:'available',updatedAt:new Date()});
 expect(await read(request.id)).toEqual(ready);
 // Losing its playable source takes the date away, and coming back dates it anew.
 await write(request.id,{state:'processing'});
 expect(await read(request.id)).toBeNull();
 await write(request.id,{state:'available'});
 expect((await read(request.id))!.getTime()).toBeGreaterThanOrEqual(ready!.getTime());
 await db.delete(s.mediaRequests).where(eq(s.mediaRequests.id,request.id));
});

run('a request imported as available is dated, and an imported date is kept',async()=>{
 const db=getDb(),known=new Date('2026-01-02T03:04:05Z');
 const [fresh,dated]=await db.insert(s.mediaRequests).values([{userId,instanceId,mediaId,state:'available'},{userId,instanceId,mediaId,state:'available',readyAt:known}]).returning();
 expect(fresh.readyAt).not.toBeNull();
 expect(dated.readyAt).toEqual(known);
 await db.delete(s.mediaRequests).where(eq(s.mediaRequests.userId,userId));
});
