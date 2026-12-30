import {afterAll,beforeAll,expect,test} from 'bun:test';
import {eq} from 'drizzle-orm';
import {getDb} from '../src/lib/server/db';
import {jobExecution,JobYield} from '../src/lib/server/queue/execution';
import * as s from '../src/lib/server/db/schema';
import {assertSeerrAccount,ownSeerr,ownSeerrSoon,type SeerrAccountScope,type getSeerr} from '../src/lib/providers/seerr/connection.server';

const enabled=process.env.COAST_DB_TEST==='1',run=enabled?test:test.skip;
let scope:SeerrAccountScope;
beforeAll(async()=>{
  if(!enabled)return;
  const db=getDb(),tag=crypto.randomUUID();
  const [user]=await db.insert(s.users).values({username:`seerr-scope-${tag}`}).returning();
  const [linkedInstance]=await db.insert(s.providerInstances).values({provider:'jellyfin',name:tag,baseUrl:'https://fixture.invalid'}).returning();
  const [instance]=await db.insert(s.providerInstances).values({provider:'seerr',name:tag,baseUrl:'https://fixture.invalid',linkedMediaInstanceId:linkedInstance.id}).returning();
  const [linked]=await db.insert(s.providerConnections).values({userId:user.id,instanceId:linkedInstance.id,externalUserId:tag}).returning();
  const [connection]=await db.insert(s.providerConnections).values({userId:user.id,instanceId:instance.id,externalUserId:'42'}).returning();
  scope={userId:user.id,instanceId:instance.id,connectionId:connection.id,accountGeneration:connection.accountGeneration,externalUserId:'42',
    linkedInstanceId:linkedInstance.id,linkedConnectionId:linked.id,linkedGeneration:linked.accountGeneration,linkedExternalUserId:tag};
});
afterAll(async()=>{
  if(!enabled||!scope)return;
  const db=getDb();await db.delete(s.users).where(eq(s.users.id,scope.userId));
  await db.delete(s.providerInstances).where(eq(s.providerInstances.id,scope.instanceId));
  await db.delete(s.providerInstances).where(eq(s.providerInstances.id,scope.linkedInstanceId));
});

run('verified dual-account scope permits a transactional observation write',async()=>{
  await getDb().transaction(async tx=>{
    const account=await assertSeerrAccount(tx,scope);
    expect(account.id).toBe(scope.connectionId);
    await tx.update(s.providerConnections).set({settings:{fixtureObserved:true}}).where(eq(s.providerConnections.id,scope.connectionId));
  });
  const [account]=await getDb().select().from(s.providerConnections).where(eq(s.providerConnections.id,scope.connectionId));
  expect(account.settings.fixtureObserved).toBe(true);
});

run('obsolete generations and identities cannot publish request observations',async()=>{
  for(const changed of [
    {...scope,accountGeneration:crypto.randomUUID()},
    {...scope,linkedGeneration:crypto.randomUUID()},
    {...scope,externalUserId:'other-request-user'},
    {...scope,linkedExternalUserId:'other-media-user'},
    {...scope,userId:crypto.randomUUID()},
    {...scope,linkedInstanceId:crypto.randomUUID()},
  ])await expect(getDb().transaction(async tx=>{
    await assertSeerrAccount(tx,changed);
    await tx.update(s.providerConnections).set({settings:{stale:true}}).where(eq(s.providerConnections.id,scope.connectionId));
  })).rejects.toThrow('account changed');
  const [account]=await getDb().select().from(s.providerConnections).where(eq(s.providerConnections.id,scope.connectionId));
  expect(account.settings.stale).toBeUndefined();
});

run('a cancelled worker cannot publish an observation even when both accounts still match',async()=>{
 const db=getDb();
 const [action]=await db.insert(s.outboxActions).values({userId:scope.userId,connectionId:scope.connectionId,kind:'seerr.sync',payload:{},state:'cancelled',attempts:1}).returning();
 await expect(jobExecution.run({id:action.id,attempts:1,purpose:'scheduled',started:performance.now(),checkpoints:0},()=>db.transaction(async tx=>{
  await assertSeerrAccount(tx,scope);
  await tx.update(s.providerConnections).set({settings:{stale:true}}).where(eq(s.providerConnections.id,scope.connectionId));
 }))).rejects.toBeInstanceOf(JobYield);
 const [account]=await db.select().from(s.providerConnections).where(eq(s.providerConnections.id,scope.connectionId));
 expect(account.settings.stale).toBeUndefined();
});

run('whoever never asked for anything gets their Seerr account when they first need it, and only through their own Jellyfin',async()=>{
  const db=getDb(),tag=crypto.randomUUID(),asked:string[]=[];
  const [admin]=await db.insert(s.users).values({username:`seerr-first-${tag}`}).returning();
  const resolve=(async(userId:string,instanceId:string)=>{
    asked.push(userId);
    const [connection]=await db.insert(s.providerConnections).values({userId,instanceId,externalUserId:'7',settings:{seerrPermissions:2}}).returning();
    return {connection:{...connection,settings:{}}};
  }) as unknown as typeof getSeerr;
  try{
    expect(await ownSeerr(admin.id,scope.instanceId,resolve)).toBeUndefined();
    expect(asked).toEqual([]);
    await db.insert(s.providerConnections).values({userId:admin.id,instanceId:scope.linkedInstanceId,externalUserId:tag});
    expect((await ownSeerr(admin.id,scope.instanceId,resolve))?.settings.seerrPermissions).toBe(2);
    expect((await ownSeerr(admin.id,scope.instanceId,resolve))?.externalUserId).toBe('7');
    expect(asked).toEqual([admin.id]);
  }finally{await db.delete(s.users).where(eq(s.users.id,admin.id));}
});

run('a list does not wait for a Seerr that keeps quiet, and has the account the next time',async()=>{
  const db=getDb(),tag=crypto.randomUUID(),answer=Promise.withResolvers<void>();
  let asked=0;
  const [admin]=await db.insert(s.users).values({username:`seerr-slow-${tag}`}).returning();
  const slow=(async(userId:string,instanceId:string)=>{
    asked++;await answer.promise;
    const [connection]=await db.insert(s.providerConnections).values({userId,instanceId,externalUserId:'8',settings:{seerrPermissions:2}}).returning();
    return {connection};
  }) as unknown as typeof getSeerr;
  const down=(async()=>{throw new TypeError('fetch failed');}) as unknown as typeof getSeerr;
  try{
    await db.insert(s.providerConnections).values({userId:admin.id,instanceId:scope.linkedInstanceId,externalUserId:tag});
    expect(await ownSeerrSoon(admin.id,scope.instanceId,slow,20)).toBeNull();
    // Whoever looks again meanwhile does not ask a second time.
    expect(await ownSeerrSoon(admin.id,scope.instanceId,slow,20)).toBeNull();
    expect(asked).toBe(1);
    answer.resolve();
    expect((await ownSeerrSoon(admin.id,scope.instanceId,slow))?.externalUserId).toBe('8');
    await db.delete(s.providerConnections).where(eq(s.providerConnections.externalUserId,'8'));
    expect(await ownSeerrSoon(admin.id,scope.instanceId,down)).toBeNull();
  }finally{await db.delete(s.users).where(eq(s.users.id,admin.id));}
});

run('a linked-account disconnect during an upstream wait blocks the eventual write',async()=>{
  const db=getDb();
  await db.update(s.providerConnections).set({status:'disconnected'}).where(eq(s.providerConnections.id,scope.linkedConnectionId));
  await expect(db.transaction(async tx=>{
    await assertSeerrAccount(tx,scope);
    await tx.update(s.providerConnections).set({settings:{stale:true}}).where(eq(s.providerConnections.id,scope.connectionId));
  })).rejects.toThrow('account changed');
  const [account]=await db.select().from(s.providerConnections).where(eq(s.providerConnections.id,scope.connectionId));
  expect(account.settings.stale).toBeUndefined();
});
