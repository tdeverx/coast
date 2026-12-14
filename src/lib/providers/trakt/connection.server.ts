import { approveHistory, revokeHistory } from '#lib/sync/history-preview.server.js';
import * as v from 'valibot';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import { getDb } from '#lib/server/db/index.js';
import { providerInstances, providerConnections, users } from '#lib/server/db/schema.js';
import { encryptCredential, decryptCredential } from '#lib/server/security/credentials.js';
import { getConfig, parseConfig } from '#lib/server/config.js';
import { TraktAdapter } from '#lib/providers/trakt/adapter.server.js';
import { getInstance, instanceTransport, instanceFetchConfig } from '#lib/providers/instances.server.js';
import { traktOAuthError } from '#lib/diagnostics.js';
import { logDiagnostic } from '#lib/server/diagnostics/index.js';
import { createProviderTransport, ProviderHttpError } from '#lib/server/security/provider-fetch.js';
import { initialTraktSync, traktAllows, traktPreferences, traktSyncSchema, type TraktDirection, type TraktFeature, type TraktTrackingPreferences } from './access';
import { cancelDisabledTraktJobs, enqueueExistingTraktShowTracking, enqueueInitialTraktImports, traktFeatureAllowed } from './access.server';
import { connectionFor, saveConnection, upgradeTraktIdentity } from '#lib/providers/connections.server.js';
import { PermanentActionError } from '#lib/server/queue/index.js';
import { jobExecution, JobYield } from '#lib/server/queue/execution.js';
import { AppError } from '#lib/server/security/errors.js';
import {isTraktCallbackUri,traktCallbackPath} from './callback';

const callbackUriSchema=v.pipe(v.string(),v.check(isTraktCallbackUri));
const savedTokenSchema=v.object({access_token:v.string(),refresh_token:v.string(),created_at:v.number(),expires_in:v.number(),redirect_uri:callbackUriSchema});
const tokenNeedsRefresh=(token:v.InferOutput<typeof savedTokenSchema>)=>(token.created_at+token.expires_in)*1000<Date.now()+60000;

/** Upgrade the merged slug identity only after the authenticated account proves it. */
export async function verifyTraktIdentity(connection:typeof providerConnections.$inferSelect,profile:{id:string;slug?:string}){
  if(!connection.settings.traktIdentityPending)return connection;
  if(profile.id!==connection.externalUserId&&profile.slug!==connection.externalUserId)
    throw new Error('Reconnect Trakt to verify the current account.');
  return getDb().transaction(async tx=>{
    const [current]=await tx.select().from(providerConnections).where(eq(providerConnections.id,connection.id)).for('update');
    if(!current||current.accountGeneration!==connection.accountGeneration||current.externalUserId!==connection.externalUserId)
      throw new Error('The connected account changed.');
    return upgradeTraktIdentity(tx, current, profile.id);
  });
}

async function traktApp(instance: typeof providerInstances.$inferSelect) {
  if (!(await getConfig()).enableTrakt)
    throw new Error('Trakt is disabled by the administrator.');
  if (!instance.credentials)
    throw new Error('Trakt application credentials are not configured.');
  return v.parse(
    v.object({ clientId: v.pipe(v.string(),v.minLength(1)) }),
    JSON.parse(await decryptCredential(instance.credentials))
  );
}

/** Public catalogue reads never use a member's access token or trigger personal sync. */
export async function getTraktCommunity(instanceId?: string) {
  if (!(await getConfig()).enableTrakt) return null;
  const [instance] = await getDb()
    .select()
    .from(providerInstances)
    .where(and(eq(providerInstances.provider, 'trakt'), eq(providerInstances.enabled, true),
      instanceId ? eq(providerInstances.id,instanceId) : undefined))
    .orderBy(providerInstances.id)
    .limit(1);
  if (!instance?.credentials) return null;
  const app = await traktApp(instance);
  return {
    instanceId: instance.id,
    cacheScope: `${instance.id}:${createHash('sha256').update(instance.credentials).digest('hex')}`,
    adapter: new TraktAdapter(instanceTransport(instance), app.clientId),
  };
}

export type TraktAuthorizationContext={origin:string;sessionId:string;returnTo:'/onboarding'|'/settings/connections'};
const authorizationSchema=v.object({
  state:v.string(),sessionHash:v.string(),clientId:v.string(),redirectUri:callbackUriSchema,
  returnTo:v.picklist(['/onboarding','/settings/connections']),expiresAt:v.number(),claimUntil:v.number(),
  sync:traktSyncSchema,tokens:v.optional(savedTokenSchema),codeHash:v.optional(v.string()),
});
const challengeChanged=()=>new AppError(409,'This Trakt linking request was replaced or cancelled. Start again.');
const digest=(value:string)=>createHash('sha256').update(value).digest('hex');
function sameSecret(a:string,b:string){return timingSafeEqual(Buffer.from(digest(a)),Buffer.from(digest(b)));}

/** A fresh, encrypted verifier belongs to this signed-in browser and exact redirect URI. */
export async function startTraktAuthorization(userId:string,instanceId:string,context:TraktAuthorizationContext,input:unknown=initialTraktSync()){
  const sync=v.parse(traktSyncSchema,input),redirectUri=context.origin+traktCallbackPath;
  if(!isTraktCallbackUri(redirectUri))throw new AppError(400,'Trakt sign-in requires Coast’s registered HTTPS address, or HTTP on localhost for local development. Open Coast at that address and try again.');
  if(!context.sessionId)throw new AppError(401,'Sign in to Coast before linking Trakt.');
  const instance=await getInstance(instanceId,'trakt'),app=await traktApp(instance),db=getDb();
  const [previous]=await db.select().from(providerConnections).where(and(eq(providerConnections.userId,userId),eq(providerConnections.instanceId,instanceId)));
  if(previous?.status==='connected')throw new AppError(409,'Disconnect the current Trakt account before linking another.');
  const verifier=randomBytes(32).toString('base64url'),state=instanceId+'.'+randomBytes(32).toString('base64url');
  const credentials=await encryptCredential(JSON.stringify({state,verifier,sessionHash:digest(context.sessionId),clientId:app.clientId,
    redirectUri,returnTo:context.returnTo,expiresAt:Date.now()+600000,claimUntil:0,sync}));
  const written=previous?await db.update(providerConnections).set({credentials,status:'disconnected',updatedAt:new Date()})
    .where(and(eq(providerConnections.id,previous.id),eq(providerConnections.status,previous.status),sql`${providerConnections.credentials} is not distinct from ${previous.credentials}`)).returning({id:providerConnections.id})
    :await db.insert(providerConnections).values({userId,instanceId,credentials,status:'disconnected'}).onConflictDoNothing({target:[providerConnections.userId,providerConnections.instanceId]}).returning({id:providerConnections.id});
  if(!written.length)throw challengeChanged();
  const parameters=new URLSearchParams({response_type:'code',client_id:app.clientId,redirect_uri:redirectUri,state,
    code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256'});
  return {url:'https://auth.trakt.tv/oauth/authorize?'+parameters};
}

function rejection(stage:'trakt-authorization'|'trakt-token-exchange'|'trakt-profile'|'trakt-token-refresh',value:unknown,status?:number){
  const errorCode=traktOAuthError(value);
  void logDiagnostic('warn','provider.failed',{provider:'trakt',stage,status,errorCode,failure:'http'});
  return errorCode ? ` (${errorCode})` : '';
}

export async function finishTraktAuthorization(userId:string,url:URL,sessionId:string){
  for(const key of ['state','code','error'])if(url.searchParams.getAll(key).length>1)throw new AppError(400,'Invalid Trakt sign-in response.');
  if(url.searchParams.has('code')&&url.searchParams.has('error'))throw new AppError(400,'Invalid Trakt sign-in response.');
  const state=url.searchParams.get('state')??'',instanceId=state.split('.')[0];
  if(!v.safeParse(v.pipe(v.string(),v.uuid()),instanceId).success)throw challengeChanged();
  const db=getDb(),[connection]=await db.select().from(providerConnections).where(and(eq(providerConnections.userId,userId),eq(providerConnections.instanceId,instanceId),eq(providerConnections.status,'disconnected')));
  if(!connection?.credentials)throw challengeChanged();
  const raw=JSON.parse(await decryptCredential(connection.credentials));
  const parsed=v.safeParse(v.object({...authorizationSchema.entries,verifier:v.pipe(v.string(),v.regex(/^[A-Za-z0-9_-]{43}$/))}),raw);
  if(!parsed.success)throw challengeChanged();
  const challenge=parsed.output;
  if(url.username||url.password||url.hash||!sameSecret(challenge.state,state)||!sessionId||!sameSecret(challenge.sessionHash,digest(sessionId))
    ||url.origin+url.pathname!==challenge.redirectUri)throw new AppError(400,'This Trakt sign-in belongs to another browser session or Coast address.');
  let expectedCredential=connection.credentials;
  const savePending=async(clear=false)=>{
    const credentials=clear?null:await encryptCredential(JSON.stringify(challenge));
    const rows=await db.update(providerConnections).set({credentials,updatedAt:new Date()}).where(and(eq(providerConnections.id,connection.id),eq(providerConnections.status,'disconnected'),eq(providerConnections.credentials,expectedCredential))).returning({id:providerConnections.id});
    if(!rows.length)throw challengeChanged();
    if(credentials)expectedCredential=credentials;
  };
  if(challenge.expiresAt<=Date.now()){await savePending(true);throw new AppError(410,'Trakt sign-in expired. Start linking again.');}
  if(url.searchParams.has('error')){
    await savePending(true);
    const reason=url.searchParams.get('error'),detail=rejection('trakt-authorization',reason);
    const message=reason==='access_denied'?'Trakt sign-in was cancelled':'Trakt did not authorize sign-in';
    throw new AppError(400,`${message}${detail}. Return to Coast and try again.`);
  }
  const code=url.searchParams.get('code');
  if(!code||code.length>2048)throw new AppError(400,'Trakt did not return a valid sign-in code.');
  if(challenge.claimUntil>Date.now())throw new AppError(409,'This Trakt sign-in is already being verified. Try again shortly.');
  if(challenge.codeHash&&!sameSecret(challenge.codeHash,digest(code)))throw challengeChanged();
  const instance=await getInstance(instanceId,'trakt'),app=await traktApp(instance);
  if(challenge.clientId!==app.clientId)throw challengeChanged();
  challenge.claimUntil=Date.now()+45000;challenge.codeHash=digest(code);await savePending();
  const adapter=new TraktAdapter(instanceTransport(instance,AbortSignal.timeout(30000)),app.clientId);
  try{
    if(!challenge.tokens){
      challenge.tokens={...await adapter.exchangeCode(code,challenge.verifier,challenge.redirectUri),redirect_uri:challenge.redirectUri};
      // The one-use code is consumed. Persist tokens before a possibly failing profile request.
      challenge.claimUntil=Date.now()+45000;await savePending();
    }
    const profile=await new TraktAdapter(instanceTransport(instance,AbortSignal.timeout(30000)),app.clientId,challenge.tokens.access_token).profile();
    const saved=await saveConnection(userId,instanceId,profile.id,profile.username,challenge.tokens,{traktSync:challenge.sync},
      {expectedCredential,slug:profile.slug,sync:challenge.sync},async(tx,linked)=>{
        const jobs=await enqueueInitialTraktImports(tx,linked);
        await tx.execute(sql`update user_onboarding set trakt_connection_id=${linked.id}::uuid,
          trakt_account_generation=${linked.accountGeneration}::uuid,import_jobs=${jobs}::jsonb where user_id=${userId}::uuid`);
      });
    return {returnTo:challenge.returnTo==='/onboarding'?'/onboarding':`/settings/connections?service=${instanceId}`,connection:saved};
  }catch(cause){
    if(cause instanceof ProviderHttpError&&[400,401,403].includes(cause.status))await savePending(true);
    else {challenge.claimUntil=Date.now()+(cause instanceof ProviderHttpError?Math.max(0,cause.retryAfterSeconds??0)*1000:0);await savePending();}
    if(cause instanceof ProviderHttpError){
      if([400,401,403].includes(cause.status)){
        const profile=!!challenge.tokens;
        const detail=rejection(profile?'trakt-profile':'trakt-token-exchange',profile?undefined:cause.responseBody,cause.status);
        const message=profile?'Trakt rejected the profile request':'Trakt rejected the sign-in code exchange';
        throw new AppError(400,`${message}${detail}. Return to Coast and start linking again.`);
      }
      if(cause.status===429)throw new AppError(429,'Trakt is busy. Wait a moment, then reload to retry this sign-in.');
      if(cause.status>=500)throw new AppError(503,'Trakt is temporarily unavailable. Reload to retry this sign-in.');
    }
    throw cause;
  }
}

export async function getTrakt(userId: string, connectionId: string, direction: TraktDirection = 'import', feature?: TraktFeature) {
  const context = await connectionFor(userId, connectionId, 'trakt'),
    app = await traktApp(context.instance);
  const disabled = () => new PermanentActionError(`Trakt ${direction} is off for this connection.`);
  if (!traktAllows(context.connection.settings, direction, feature)) throw disabled();
  if (!context.connection.credentials) throw new Error('Reconnect Trakt to continue.');
  const decoded=v.safeParse(savedTokenSchema,JSON.parse(await decryptCredential(context.connection.credentials)));
  if(!decoded.success)throw new PermanentActionError('Reconnect Trakt using browser sign-in.','identity');
  const initial=decoded.output;
  // Valid tokens do not need a transaction or the rotating-refresh-token lock.
  const token = !tokenNeedsRefresh(initial)?initial:await getDb().transaction(async (tx) => {
    // Refresh tokens may rotate: concurrent API/worker requests must consume only the latest token.
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${`trakt-refresh:${connectionId}`},0))`
    );
    const [current] = await tx
      .select()
      .from(providerConnections)
      .where(
        and(
          eq(providerConnections.id, connectionId),
          eq(providerConnections.userId, userId),
          eq(providerConnections.status, 'connected')
        )
      );
    if (!current?.credentials || current.accountGeneration !== context.connection.accountGeneration) throw new Error('Reconnect Trakt to continue.');
    if (!traktAllows(current.settings, direction, feature)) throw disabled();
    let saved = v.parse(
      savedTokenSchema,
      JSON.parse(await decryptCredential(current.credentials))
    );
    if (tokenNeedsRefresh(saved)) {
      const refreshed = await new TraktAdapter(
        instanceTransport(context.instance),
        app.clientId
      ).refresh(saved.refresh_token,saved.redirect_uri).catch(cause=>{
        if(cause instanceof ProviderHttpError&&[400,401,403].includes(cause.status))
          rejection('trakt-token-refresh',cause.responseBody,cause.status);
        throw cause;
      });
      saved={...refreshed,redirect_uri:saved.redirect_uri};
      await tx
        .update(providerConnections)
        .set({
          credentials: await encryptCredential(JSON.stringify(saved)),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(providerConnections.id, connectionId),
            eq(providerConnections.accountGeneration,context.connection.accountGeneration),
            eq(providerConnections.status, 'connected')
          )
        );
    }
    return saved;
  });
  const beforeDispatch = async () => {
    const job=jobExecution.getStore();
    const [active]=await getDb().select({
      config: sql<unknown>`(select value from system_settings where key='coast')`,
      allowed: traktFeatureAllowed(direction, feature),
      jobAllowed: job?.userId && job.kind
        ? sql<boolean>`coast_job_allowed(${job.userId}::uuid,${job.kind},${job.payload ?? {}}::jsonb)`
        : sql<boolean>`true`,
      leased: job ? sql<boolean>`exists(select 1 from outbox_actions where id=${job.id}
        and state='running' and attempts=${job.attempts})` : sql<boolean>`true`,
    }).from(providerConnections)
      .innerJoin(providerInstances,eq(providerInstances.id,providerConnections.instanceId))
      .innerJoin(users,eq(users.id,providerConnections.userId))
      .where(and(eq(providerConnections.id,connectionId),eq(providerConnections.userId,userId),
        eq(providerConnections.accountGeneration,context.connection.accountGeneration),eq(providerConnections.status,'connected'),
        eq(providerInstances.enabled,true),eq(users.disabled,false)));
    if(!active || !parseConfig(active.config).enableTrakt)throw new PermanentActionError('The connected Trakt account changed or is disabled.');
    if (!active.leased || !active.jobAllowed) throw new JobYield();
    if (active.allowed !== true) throw disabled();
    return 'job-policy-checked' as const;
  };
  const adapter=new TraktAdapter(async(path,init)=>{
    if (init?.method && !['GET','HEAD'].includes(init.method.toUpperCase()) && direction !== 'export')
      throw new PermanentActionError('This Trakt operation requires export permission.');
    const config = await instanceFetchConfig(context.instance);
    return createProviderTransport({ ...config, beforeDispatch })(path,init);
  },app.clientId,token.access_token);
  const connection=context.connection.settings.traktIdentityPending
    ? await verifyTraktIdentity(context.connection,await adapter.profile()) : context.connection;
  const preferences = traktPreferences(connection.settings);
  const sync: TraktTrackingPreferences = direction === 'export' ? preferences.export : { ...preferences.import, scrobble: false };
  return { ...context, connection, adapter, sync };
}

export async function updateSyncPreferences(
  userId: string,
  connectionId: string,
  input: unknown
) {
  const {connection:expected}=await connectionFor(userId, connectionId, 'trakt');
  const { traktSync, accountGeneration,previewId } = v.parse(v.object({
    previewId:v.optional(v.pipe(v.string(),v.uuid())),
    accountGeneration: v.pipe(v.string(), v.uuid()),
    traktSync: traktSyncSchema,
  }), input);
  await getDb().transaction(async tx=>{
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId}, 0))`);
    const [current]=await tx.select().from(providerConnections).where(and(eq(providerConnections.id,connectionId),eq(providerConnections.userId,userId))).for('update');
    if(!current||current.accountGeneration!==accountGeneration||current.accountGeneration!==expected.accountGeneration||current.status!=='connected')
      throw new AppError(409,'The connected account changed. Reload before saving preferences.');
    const enabling=traktSync.export.history&&(!!previewId||!traktPreferences(current.settings).export.history);
    if(enabling)await approveHistory(tx,current,'trakt',previewId);
    if(!traktSync.export.history)await revokeHistory(tx,connectionId);
    const [saved] = await tx.update(providerConnections).set({
      settings: sql`(${providerConnections.settings} - 'sync' - 'traktAccess' - 'liveRead' - 'historyPending') || ${{ traktSync }}::jsonb`,
      updatedAt: new Date(),
    }).where(eq(providerConnections.id,connectionId)).returning();
    await cancelDisabledTraktJobs(tx, saved, current.settings);
    await enqueueExistingTraktShowTracking(tx, saved, current.settings,enabling?previewId:undefined);
  });
  return { accountGeneration, traktSync };
}
