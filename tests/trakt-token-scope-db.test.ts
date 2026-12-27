import {afterAll,beforeAll,expect,spyOn,test} from 'bun:test';
import {and,eq,sql} from 'drizzle-orm';
import {getDb} from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import {decryptCredential,encryptCredential} from '../src/lib/server/security/credentials';
import {finishTraktAuthorization,getTrakt,startTraktAuthorization,updateSyncPreferences} from '../src/lib/providers/trakt/connection.server';

import {saveConnection} from '../src/lib/providers/connections.server';
import * as instances from '../src/lib/providers/instances.server';
import {GET as traktCallback} from '../src/routes/(classic)/connections/trakt/callback/+server';
import {context as diagnosticContext,diagnosticStore} from '../src/lib/server/diagnostics';
import {ProviderHttpError} from '../src/lib/server/security/provider-fetch';
import * as providerFetch from '../src/lib/server/security/provider-fetch';
import {initialTraktSync, type TraktSync} from '../src/lib/providers/trakt/access';
import {providerRequestMetrics,queueProviderRequest} from '../src/lib/server/security/request-priority';
import {jobExecution,JobYield} from '../src/lib/server/queue/execution';

const enabled=process.env.COAST_DB_TEST==='1',run=enabled?test:test.skip;
let userId:string,instanceId:string,connectionId:string;
beforeAll(async()=>{
  if(!enabled)return;const db=getDb(),tag=crypto.randomUUID();
  const [user]=await db.insert(s.users).values({username:`trakt-token-${tag}`}).returning();userId=user.id;
  const credentials=await encryptCredential(JSON.stringify({clientId:'fixture-client',clientSecret:'fixture-secret'}));
  const [instance]=await db.insert(s.providerInstances).values({provider:'trakt',name:tag,baseUrl:'https://api.trakt.tv',credentials}).returning();instanceId=instance.id;
  const token=await encryptCredential(JSON.stringify({access_token:'fixture-valid',refresh_token:'fixture-refresh',created_at:Math.floor(Date.now()/1000),expires_in:3600,redirect_uri:'https://coast.example/connections/trakt/callback'}));
  const [connection]=await db.insert(s.providerConnections).values({userId,instanceId,externalUserId:tag,credentials:token}).returning();connectionId=connection.id;
});
afterAll(async()=>{if(enabled){const db=getDb();await db.delete(s.users).where(eq(s.users.id,userId));await db.delete(s.providerInstances).where(eq(s.providerInstances.id,instanceId));}});

run('valid Trakt token resolution does not wait for another request holding the refresh lock',async()=>{
  let locked!:()=>void,release!:()=>void;
  const entered=new Promise<void>(resolve=>{locked=resolve;}),hold=new Promise<void>(resolve=>{release=resolve;});
  const lock=getDb().transaction(async tx=>{await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`trakt-refresh:${connectionId}`},0))`);locked();await hold;});
  await entered;
  const resolving=getTrakt(userId,connectionId);
  try {
    const resolved=await Promise.race([resolving.then(()=>true),Bun.sleep(1000).then(()=>false)]);
    expect(resolved).toBe(true);
  } finally {release();await lock;await resolving;}
});

run('an adapter resolved before an account switch rejects before invoking the upstream transport',async()=>{
  const resolved=await getTrakt(userId,connectionId);
  await getDb().update(s.providerConnections).set({externalUserId:crypto.randomUUID()}).where(eq(s.providerConnections.id,connectionId));
  await expect(resolved.adapter.profile()).rejects.toThrow('account changed');
});

const selected = (imports: boolean, exports: boolean): TraktSync => {
  const result = initialTraktSync();
  if (!imports) for (const feature of Object.keys(result.import) as (keyof TraktSync['import'])[]) result.import[feature] = false;
  result.export.watchlist = exports;
  return result;
};

const fixtureTokens = {access_token:'fixture-device-access',refresh_token:'fixture-device-refresh',created_at:1,expires_in:3600,token_type:'bearer',scope:'public'};

run('import-only credentials cannot write and revoking export stops a write waiting for a provider slot',async()=>{
  const read=await getTrakt(userId,connectionId);
  await expect(read.adapter.write('watchlist',{movies:[]})).rejects.toThrow('export');
  await expect(getTrakt(userId,connectionId,'export')).rejects.toThrow('export');
  const preferences={accountGeneration:read.connection.accountGeneration};
  await expect(updateSyncPreferences(userId,connectionId,{...preferences,accountGeneration:crypto.randomUUID(),traktSync:selected(true,true)})).rejects.toThrow('account changed');
  const [legacy]=await getDb().insert(s.outboxActions).values({userId,connectionId,accountGeneration:preferences.accountGeneration,
    kind:'trakt.export',payload:{category:'watchlist'},state:'pending'}).returning({id:s.outboxActions.id});
  await updateSyncPreferences(userId,connectionId,{...preferences,traktSync:selected(false,true)});
  const [oldWork]=await getDb().select({state:s.outboxActions.state}).from(s.outboxActions).where(eq(s.outboxActions.id,legacy.id));
  expect(oldWork.state).toBe('cancelled');
  await expect(getTrakt(userId,connectionId)).rejects.toThrow('import');
  const write=await getTrakt(userId,connectionId,'export','watchlist');
  let release!:()=>void;
  const hold=new Promise<void>(resolve=>{release=resolve;});
  const slot=queueProviderRequest('https://api.trakt.tv',0,()=>hold);
  const fetch=spyOn(globalThis,'fetch').mockRejectedValue(new Error('Unexpected upstream request'));
  const waiting=write.adapter.write('watchlist',{movies:[]});
  try {
    const deadline=performance.now()+3000;
    while(!providerRequestMetrics().providerWaiting && performance.now()<deadline)await Bun.sleep(5);
    expect(providerRequestMetrics().providerWaiting).toBe(1);
    await updateSyncPreferences(userId,connectionId,{...preferences,traktSync:selected(true,false)});
    release();await slot;
    await expect(waiting).rejects.toThrow('export');
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    release();await Promise.allSettled([slot,waiting]);fetch.mockRestore();
  }
});

run('restoring export cannot resume an adapter owned by a cancelled worker',async()=>{
  const db=getDb();
  const [current]=await db.select().from(s.providerConnections).where(eq(s.providerConnections.id,connectionId));
  const allow={accountGeneration:current.accountGeneration,traktSync:selected(true,true)};
  allow.traktSync.export.ratings = true;
  await updateSyncPreferences(userId,connectionId,allow);
  const [job]=await db.insert(s.outboxActions).values({userId,connectionId,accountGeneration:current.accountGeneration,
    kind:'trakt.export',payload:{category:'watchlist'},state:'running',attempts:1}).returning({id:s.outboxActions.id});
  const [ratings]=await db.insert(s.outboxActions).values({userId,connectionId,accountGeneration:current.accountGeneration,
    kind:'trakt.export',payload:{category:'ratings'},state:'pending'}).returning({id:s.outboxActions.id});
  const adapter=(await getTrakt(userId,connectionId,'export','watchlist')).adapter;
  await updateSyncPreferences(userId,connectionId,{...allow,traktSync:{
    ...allow.traktSync,export:{...allow.traktSync.export,watchlist:false},
  }});
  expect((await db.select().from(s.outboxActions).where(eq(s.outboxActions.id,ratings.id)))[0].state).toBe('pending');
  expect((await getTrakt(userId,connectionId,'export','ratings')).sync.ratings).toBe(true);
  await expect(getTrakt(userId,connectionId,'export','watchlist')).rejects.toThrow('export');
  await updateSyncPreferences(userId,connectionId,allow);
  const fetch=spyOn(globalThis,'fetch').mockRejectedValue(new Error('Unexpected upstream request'));
  try {
    await expect(jobExecution.run({id:job.id,attempts:1,purpose:'manual',started:performance.now(),checkpoints:0},
      ()=>adapter.write('watchlist',{movies:[]}))).rejects.toBeInstanceOf(JobYield);
    expect(fetch).not.toHaveBeenCalled();
  } finally {fetch.mockRestore();}
});

async function withAuthorization(testLink: (owner: string, upstream: {
  profileId: string; token: () => Promise<typeof fixtureTokens>; profile: () => Promise<void>;
}) => Promise<void>) {
  const db = getDb();
  const [owner] = await db.insert(s.users).values({username:'device-'+crypto.randomUUID()}).returning();
  const upstream = {profileId:crypto.randomUUID() as string,token:async()=>fixtureTokens,profile:async()=>{}};
  const transport = spyOn(instances, 'instanceTransport').mockReturnValue(async path => {
    if (path === '/oauth/token') return upstream.token();
    if (path === '/users/settings') { await upstream.profile(); return {user:{username:'Fixture',ids:{uuid:upstream.profileId}}}; }
    throw new Error('Unexpected synthetic Trakt call.');
  });
  try { await testLink(owner.id, upstream); }
  finally { transport.mockRestore(); await db.delete(s.users).where(eq(s.users.id,owner.id)); }
}

run('Trakt OAuth credentials go to the auth host while account reads go to the API host', async () => {
  const [instance] = await getDb().select().from(s.providerInstances).where(eq(s.providerInstances.id,instanceId));
  const destinations: string[] = [];
  const transport = spyOn(providerFetch, 'createProviderTransport').mockImplementation(config => async path => {
    destinations.push(config.baseUrl + path);
    return null;
  });
  try {
    const send = instances.instanceTransport(instance);
    const paths = ['/oauth/token','/oauth/revoke','/users/settings'];
    for (const path of paths) await send(path);
    expect(destinations).toEqual(paths.map((path, index) => (index < 2 ? 'https://auth.trakt.tv' : 'https://api.trakt.tv') + path));
  } finally { transport.mockRestore(); }
});

const authorizationContext={origin:'https://coast.example',sessionId:'fixture-browser-session',returnTo:'/settings/connections' as const};
const callback=(authorization:{url:string})=>{
 const signIn=new URL(authorization.url),url=new URL('/connections/trakt/callback',authorizationContext.origin);
 url.searchParams.set('state',signIn.searchParams.get('state')!);url.searchParams.set('code','fixture-authorization-code');return url;
};
run('PKCE linking queues the selected first imports even when recurring Trakt jobs are disabled',async()=>{
 const db=getDb(),[instance]=await db.select().from(s.providerInstances).where(eq(s.providerInstances.id,instanceId));
 await db.update(s.providerInstances).set({settings:{...instance.settings,trackingEnabled:false,listsEnabled:false}}).where(eq(s.providerInstances.id,instanceId));
 try{await withAuthorization(async owner=>{
  const sync=selected(false,false);sync.import.history=true;sync.import.lists=true;
  const authorization=await startTraktAuthorization(owner,instanceId,authorizationContext,sync);
  const linked=await finishTraktAuthorization(owner,callback(authorization),authorizationContext.sessionId);
  const [connection]=await db.select().from(s.providerConnections).where(eq(s.providerConnections.id,linked.connection.id));
  const jobs=await db.select().from(s.outboxActions).where(eq(s.outboxActions.connectionId,linked.connection.id));
  expect(jobs.map(job=>job.kind)).toEqual(['trakt.import']);
  expect(jobs[0].payload.includeLists).toBe(true);
  for(const job of jobs){expect(job.accountGeneration).toBe(connection.accountGeneration);expect(job.payload).toMatchObject({initialImport:true,_manual:true,_jobPurpose:'bootstrap'});}
  expect((await db.select().from(s.providerInstances).where(eq(s.providerInstances.id,instanceId)))[0].settings).toMatchObject({trackingEnabled:false,listsEnabled:false});
 });}finally{await db.update(s.providerInstances).set({settings:instance.settings}).where(eq(s.providerInstances.id,instanceId));}
});
run('PKCE linking preserves account identities and the selected per-feature consent',async()=>{
 await withAuthorization(async(owner,upstream)=>{
  const db=getDb(),accountA=upstream.profileId;
  const lookup=async()=>(await db.select().from(s.providerConnections).where(eq(s.providerConnections.userId,owner)))[0];
  const link=async(sync=initialTraktSync())=>{
   const authorization=await startTraktAuthorization(owner,instanceId,authorizationContext,sync),url=new URL(authorization.url);
   const pending=await lookup(),stored=JSON.parse(await decryptCredential(pending.credentials!));
   expect(pending.credentials).not.toContain(stored.verifier);expect(url.searchParams.has('code_verifier')).toBe(false);
   expect(stored.sync).toEqual(sync);expect(url.searchParams.get('code_challenge_method')).toBe('S256');
   expect(url.searchParams.get('code_challenge')).toBe(new Bun.CryptoHasher('sha256').update(stored.verifier).digest('base64url'));
   await finishTraktAuthorization(owner,callback(authorization),authorizationContext.sessionId);return lookup();
  };
  const first=await link(),chosen=selected(true,true);chosen.import.ratings=false;chosen.import.collection=true;
  const disconnect=()=>db.update(s.providerConnections).set({status:'disconnected',credentials:null}).where(eq(s.providerConnections.id,first.id));
  await disconnect();
  const [write]=await db.insert(s.outboxActions).values({userId:owner,connectionId:first.id,accountGeneration:first.accountGeneration,kind:'trakt.export',payload:{category:'watchlist'}}).returning();
  const same=await link(selected(false,false));expect(same.accountGeneration).toBe(first.accountGeneration);
  expect(same.settings.traktSync).toEqual(selected(false,false));
  expect((await db.select().from(s.outboxActions).where(eq(s.outboxActions.id,write.id)))[0].state).toBe('cancelled');
  await disconnect();upstream.profileId=crypto.randomUUID();
  const outgoing=selected(false,true);
  outgoing.export.history=true;
  const other=await link(outgoing);
  expect(other.settings.historyPending).toBe(true);
  expect((await db.select().from(s.outboxActions).where(and(eq(s.outboxActions.connectionId,other.id),
    eq(s.outboxActions.compactionKey,'trakt-history-backfill'))))).toHaveLength(0);
  expect(other.accountGeneration).not.toBe(first.accountGeneration);expect(other.settings.traktSync).toEqual(selected(false,true));
  await disconnect();upstream.profileId=accountA;const restored=await link(chosen);
  expect(restored.syncAccountId).toBe(first.syncAccountId);expect(restored.settings.traktSync).toEqual(chosen);
 });
});
run('overlapping and replaced PKCE callbacks cannot exchange twice or publish stale consent',async()=>{
 await withAuthorization(async(owner,upstream)=>{
  const first=await startTraktAuthorization(owner,instanceId,authorizationContext,selected(false,true));
  let entered!:()=>void,release!:()=>void,exchanges=0;
  const started=new Promise<void>(resolve=>entered=resolve),held=new Promise<void>(resolve=>release=resolve);
  upstream.token=async()=>{exchanges++;entered();await held;return fixtureTokens;};
  const outstanding=finishTraktAuthorization(owner,callback(first),authorizationContext.sessionId).catch((cause:unknown)=>cause);
  try{
   await started;
   await expect(finishTraktAuthorization(owner,callback(first),authorizationContext.sessionId)).rejects.toThrow('already being verified');expect(exchanges).toBe(1);
   const next=await startTraktAuthorization(owner,instanceId,authorizationContext);release();
   expect(await outstanding).toMatchObject({status:409});
   await expect(finishTraktAuthorization(owner,callback(first),authorizationContext.sessionId)).rejects.toThrow('another browser');
   expect(exchanges).toBe(1);
   await finishTraktAuthorization(owner,callback(next),authorizationContext.sessionId);
   const [saved]=await getDb().select().from(s.providerConnections).where(eq(s.providerConnections.userId,owner));
   expect(saved.settings.traktSync).toEqual(initialTraktSync());
   await expect(finishTraktAuthorization(owner,callback(next),authorizationContext.sessionId)).rejects.toThrow('replaced or cancelled');
  }finally{release();await outstanding;}
 });
});
run('PKCE rejects wrong browser, user, origin, state, repeated fields, expired and declined attempts before exchange',async()=>{
 await withAuthorization(async(owner,upstream)=>{
  let exchanges=0;upstream.token=async()=>{exchanges++;return fixtureTokens;};
  const authorization=await startTraktAuthorization(owner,instanceId,authorizationContext),url=callback(authorization);
  await expect(finishTraktAuthorization(owner,url,'another-browser')).rejects.toThrow('another browser');
  await expect(finishTraktAuthorization(userId,url,authorizationContext.sessionId)).rejects.toThrow('replaced or cancelled');
  const wrongOrigin=new URL(url);wrongOrigin.host='other.example';
  await expect(finishTraktAuthorization(owner,wrongOrigin,authorizationContext.sessionId)).rejects.toThrow('another browser');
  const wrongState=new URL(url);wrongState.searchParams.set('state',instanceId+'.wrong');
  await expect(finishTraktAuthorization(owner,wrongState,authorizationContext.sessionId)).rejects.toThrow('another browser');
  const repeated=new URL(url);repeated.searchParams.append('code','second');
  await expect(finishTraktAuthorization(owner,repeated,authorizationContext.sessionId)).rejects.toThrow('Invalid');
  const denied=new URL(url);denied.searchParams.delete('code');denied.searchParams.set('error','access_denied');
  await expect(finishTraktAuthorization(owner,denied,authorizationContext.sessionId)).rejects.toThrow('cancelled');
  const next=await startTraktAuthorization(owner,instanceId,authorizationContext),db=getDb();
  const [row]=await db.select().from(s.providerConnections).where(eq(s.providerConnections.userId,owner));
  const expired={...JSON.parse(await decryptCredential(row.credentials!)),expiresAt:0};
  await db.update(s.providerConnections).set({credentials:await encryptCredential(JSON.stringify(expired))}).where(eq(s.providerConnections.id,row.id));
  await expect(finishTraktAuthorization(owner,callback(next),authorizationContext.sessionId)).rejects.toThrow('expired');expect(exchanges).toBe(0);
 });
});
run('PKCE saves exchanged tokens across a profile outage and works without a client secret',async()=>{
 const db=getDb(),[instance]=await db.select().from(s.providerInstances).where(eq(s.providerInstances.id,instanceId));
 await db.update(s.providerInstances).set({credentials:await encryptCredential(JSON.stringify({clientId:'fixture-client'}))}).where(eq(s.providerInstances.id,instanceId));
 try{await withAuthorization(async(owner,upstream)=>{
  const authorization=await startTraktAuthorization(owner,instanceId,authorizationContext);let exchanges=0;
  upstream.token=async()=>{exchanges++;return fixtureTokens;};upstream.profile=async()=>{throw new ProviderHttpError(503);};
  await expect(finishTraktAuthorization(owner,callback(authorization),authorizationContext.sessionId)).rejects.toMatchObject({status:503});
  upstream.profile=async()=>{};
  expect(await finishTraktAuthorization(owner,callback(authorization),authorizationContext.sessionId)).toMatchObject({returnTo:`/settings/connections?service=${instanceId}`});expect(exchanges).toBe(1);
  const [saved]=await db.select().from(s.providerConnections).where(eq(s.providerConnections.userId,owner));
  expect(JSON.parse(await decryptCredential(saved.credentials!)).redirect_uri).toBe('https://coast.example/connections/trakt/callback');
  upstream.token=async()=>{exchanges++;return {...fixtureTokens,created_at:Math.floor(Date.now()/1000)};};
  await getTrakt(owner,saved.id);
  const [refreshed]=await db.select().from(s.providerConnections).where(eq(s.providerConnections.id,saved.id));
  expect(JSON.parse(await decryptCredential(refreshed.credentials!)).redirect_uri).toBe('https://coast.example/connections/trakt/callback');
  await getTrakt(owner,saved.id);expect(exchanges).toBe(2);
 });}finally{await db.update(s.providerInstances).set({credentials:instance.credentials}).where(eq(s.providerInstances.id,instanceId));}
});
run('loopback HTTP PKCE linking retains its exact callback through token resolution and refresh',async()=>{
 for(const origin of ['http://127.0.0.1:5291','http://localhost:5291','http://[::1]:5291']){
  await withAuthorization(async(owner,upstream)=>{
   const context={...authorizationContext,origin},redirectUri=origin+'/connections/trakt/callback';
   for(const invalid of ['http://coast.example','http://192.168.0.18:5291','http://0.0.0.0:5291'])
    await expect(startTraktAuthorization(owner,instanceId,{...context,origin:invalid})).rejects.toThrow('HTTPS');
   const authorization=await startTraktAuthorization(owner,instanceId,context);
   const signIn=new URL(authorization.url),response=new URL(redirectUri);
   expect(signIn.searchParams.get('redirect_uri')).toBe(redirectUri);
   response.searchParams.set('state',signIn.searchParams.get('state')!);response.searchParams.set('code','fixture-loopback-code');
   const fragment=new URL(response);fragment.hash='fragment';
   await expect(finishTraktAuthorization(owner,fragment,context.sessionId)).rejects.toThrow('another browser');
   const linked=await finishTraktAuthorization(owner,response,context.sessionId),db=getDb();
   const read=async()=>JSON.parse(await decryptCredential((await db.select().from(s.providerConnections).where(eq(s.providerConnections.id,linked.connection.id)))[0].credentials!));
   expect((await read()).redirect_uri).toBe(redirectUri);
   let refreshes=0;upstream.token=async()=>{refreshes++;return {...fixtureTokens,created_at:Math.floor(Date.now()/1000)};};
   await getTrakt(owner,linked.connection.id);expect(refreshes).toBe(1);
   expect((await read()).redirect_uri).toBe(redirectUri);
   await getTrakt(owner,linked.connection.id);expect(refreshes).toBe(1);
  });
 }
});

run('the Trakt callback exposes only known exchange errors and separates profile rejection',async()=>{
 const [owner]=await getDb().insert(s.users).values({username:crypto.randomUUID()}).returning();
 const send=providerFetch.createProviderTransport({provider:'trakt',baseUrl:'https://1.1.1.1:8905',approved:true,allowedPorts:[8905]});
 const link=spyOn(instances,'instanceTransport').mockReturnValue(send);
 let mode='invalid_grant';
 const original=globalThis.fetch;
 globalThis.fetch=Object.assign(async(input:RequestInfo|URL,init?:RequestInit)=>{
  const token=new URL(String(input)).pathname==='/oauth/token';
  if(token){
   expect(init?.method).toBe('POST');
   expect(new Headers(init?.headers).get('content-type')).toBe('application/json');
   if(mode==='profile')return Response.json(fixtureTokens);
  }
  return Response.json({error:token?mode:'invalid_client',error_description:'private response',extra:'private response'},{status:token?400:403});
 },{preconnect:original.preconnect});
 try{
  for(const reason of ['invalid_grant','private response','profile']){
   mode=reason;
   const url=callback(await startTraktAuthorization(owner.id,instanceId,authorizationContext));
   const event={url,locals:{user:owner,home:{sessionId:authorizationContext.sessionId}},setHeaders:()=>{}} as unknown as Parameters<typeof traktCallback>[0];
   const id=crypto.randomUUID();
   const message=reason==='profile'?'Trakt rejected the profile request':'Trakt rejected the sign-in code exchange'+(reason==='invalid_grant'?' (invalid_grant)':'');
   await expect(diagnosticContext.run(id,()=>traktCallback(event))).rejects.toMatchObject({status:400,body:{message:message+'. Return to Coast and start linking again.'}});
   const rows=(await diagnosticStore.recent()).filter(row=>row.correlationId===id&&row.kind==='provider.failed');
   expect(rows).toHaveLength(1);
   expect(rows[0].detail.stage).toBe(reason==='profile'?'trakt-profile':'trakt-token-exchange');
   if(reason==='invalid_grant')expect(rows[0].detail.errorCode).toBe(reason);
   else expect(rows[0].detail.errorCode).toBeUndefined();
   expect(JSON.stringify(rows)).not.toContain('private response');
  }
 }finally{globalThis.fetch=original;link.mockRestore();await getDb().delete(s.users).where(eq(s.users.id,owner.id));}
});
run('PKCE respects provider cooldowns and invalidates a rejected code without linking',async()=>{
 await withAuthorization(async(owner,upstream)=>{
  await expect(startTraktAuthorization(owner,instanceId,{...authorizationContext,origin:'http://coast.example'})).rejects.toThrow('HTTPS');
  const authorization=await startTraktAuthorization(owner,instanceId,authorizationContext),db=getDb();let exchanges=0;
  upstream.token=async()=>{exchanges++;throw new ProviderHttpError(429,45);};
  const before=Date.now();
  await expect(finishTraktAuthorization(owner,callback(authorization),authorizationContext.sessionId)).rejects.toMatchObject({status:429});
  await expect(finishTraktAuthorization(owner,callback(authorization),authorizationContext.sessionId)).rejects.toThrow('already being verified');
  const [row]=await db.select().from(s.providerConnections).where(eq(s.providerConnections.userId,owner));
  const pending=JSON.parse(await decryptCredential(row.credentials!));expect(pending.claimUntil).toBeGreaterThanOrEqual(before+45000);expect(exchanges).toBe(1);
  await db.update(s.providerConnections).set({credentials:await encryptCredential(JSON.stringify({...pending,claimUntil:0}))}).where(eq(s.providerConnections.id,row.id));
  upstream.token=async()=>{exchanges++;throw new ProviderHttpError(400);};
  await expect(finishTraktAuthorization(owner,callback(authorization),authorizationContext.sessionId)).rejects.toMatchObject({status:400});
  expect((await db.select().from(s.providerConnections).where(eq(s.providerConnections.id,row.id)))[0]).toMatchObject({credentials:null,status:'disconnected'});
 });
});

run('switching Trakt accounts cannot discard an unconfirmed history write',async()=>{
  const db=getDb();
  const [user]=await db.insert(s.users).values({username:'uncertain-'+crypto.randomUUID()}).returning();
  try {
    const original=crypto.randomUUID();
    const saved=await saveConnection(user.id,instanceId,original,'Original',{});
    const kind='trakt-write:movie:23:1700000000000';
    await db.insert(s.syncCheckpoints).values({connectionId:saved.id,kind,cursor:'unconfirmed'});
    await expect(saveConnection(user.id,instanceId,crypto.randomUUID(),'Other',{})).rejects.toThrow('pending history writes');
    await saveConnection(user.id,instanceId,original,'Original',{});
    const [receipt]=await db.select().from(s.syncCheckpoints).where(eq(s.syncCheckpoints.connectionId,saved.id));
    expect(receipt.kind).toBe(kind);
  } finally {await db.delete(s.users).where(eq(s.users.id,user.id));}
});
