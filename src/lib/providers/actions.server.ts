import { requestPriority } from '#lib/server/security/request-priority.js';
import { getFeatureConfig, sharedProviderFeatures } from '#lib/server/features.js';
import { getConfig } from '#lib/server/config.js';
import * as v from 'valibot';
import {
  registerActionHandler,
  enqueueAction,
  PermanentActionError,
  tagDiagnosticStage,
  type ActionHandler,
} from '#lib/server/queue/index.js';
import { ProviderActionError } from '#lib/providers/contracts.js';
import { connectionFor } from '#lib/providers/connections.server.js';
import { getTrakt } from '#lib/providers/trakt/connection.server.js';
import { refreshRequests, executeSeerrRequest, executeSeerrManagement } from '#lib/providers/seerr/requests.server.js';
import { startProviderMaintenance } from '#lib/providers/maintenance.server.js';

const uuid = v.pipe(v.string(), v.uuid());

export function registerProviderActions(options: { maintenance?: boolean } = {}) {
  registerActionHandler('feature.reconcile', async action => (await import('#lib/application/feature-transition.server.js')).reconcileFeatures(action));
  registerActionHandler('benchmark.run', async action => (await import('#lib/benchmarks/service.server.js')).executeBenchmark(action));
  const register = (kind: string, handler: ActionHandler) =>
    registerActionHandler(kind, async (action) => {
      try {
        const config = action.kind.startsWith('steam.') || action.kind.startsWith('seerr.')
          ? action.kind === 'seerr.sync' && !action.connectionId ? await sharedProviderFeatures(await getConfig()) : await getFeatureConfig(action.userId)
          : await getConfig();
        if ((action.kind.startsWith('trakt.') && !config.enableTrakt) || (action.kind.startsWith('seerr.') && !config.enableRequests) || (action.kind.startsWith('steam.') && !config.experimentalGaming))
          throw new PermanentActionError('This service is disabled by the administrator.');
        return await handler(action);
      } catch (error) {
        if (error instanceof ProviderActionError) throw new PermanentActionError(error.message,error.code);
        throw error;
      }
    });
  register('taste.refresh',async()=> (await import('#lib/social/taste-cache.server.js')).refreshTasteCaches());
  register('jellyfin.member-policy',async action=>(await import('#lib/server/auth/account-management.server.js')).executeMemberPolicy(action));
  register('planning.reminder',async action=>(await import('#lib/planning/service.server.js')).remindPlan(action.userId,v.parse(uuid,action.payload.planId)));
  register('webhook.deliver', async action => (await import('#lib/server/public-api/webhooks.server.js')).deliverWebhook(action));
  if (options.maintenance !== false) startProviderMaintenance();
  register('jellyfin.updates',async action=>(await import('#lib/providers/jellyfin/updates.server.js')).pollCompanion(action));
  register('jellyfin.delta',async action=>(await import('#lib/providers/jellyfin/updates.server.js')).applyCompanionDelta(action));
  register('jellyfin.streams',async action=>{
    let scanner;
    try{scanner=await import('#lib/providers/jellyfin/stream-history.server.js');}
    catch(error){tagDiagnosticStage(error,'streams-module');throw error;}
    return scanner.scanServerStreams(action);
  });
  register('igdb.game-credits',async action=>{v.parse(uuid,action.payload.instanceId);return (await import('#lib/providers/imdb/enrichment.server.js')).enrichGameCredits();});
  register('igdb.steam-metadata', async action => (await import('#lib/providers/steam/sync.server.js')).syncSteamMetadata(action));
  register('steam.appinfo', async action => (await import('#lib/providers/steam/sync.server.js')).syncSteamAppInfo(action));
  register('steam.sync', async action => (await import('#lib/providers/steam/sync.server.js')).syncSteam(action));
  register('steam.achievements', async action => (await import('#lib/providers/steam/sync.server.js')).syncSteamAchievements(action));
  register('catalogue.user-scan', async action => (await import('#lib/catalogue/maintenance.server.js')).scanUserCatalogue(action));
  register('trakt.air-schedule', async action => (await import('#lib/catalogue/air-schedule.server.js'))
    .refreshTraktAirSchedule(action,v.parse(uuid,action.payload.instanceId)));
  for(const provider of ['tmdb','igdb','trakt'])register(`${provider}.recommendations`,async action=>(await import('#lib/recommendations/providers.server.js')).refreshProviderRecommendations(action));
  register('tmdb.refresh', async action => {
    v.parse(v.object({ instanceId: uuid, force: v.optional(v.boolean(), false) }), action.payload);
    return (await import('#lib/catalogue/maintenance.server.js')).refreshSharedMetadata(action);
  });
  register('social.checkin-complete',async action=>{await (await import('#lib/social/presence.server.js')).completeCheckin(action.userId,v.parse(uuid,action.payload.checkinId));});
  for(const provider of ['jellyfin','steam'] as const)register(`${provider}.live`,async action=>{if(action.connectionId)return (await import('#lib/social/provider-live.server.js')).pollProviderLive(action.userId,action.connectionId,provider);});
  register('trakt.live',async action=>{if(action.connectionId)await (await import('#lib/social/trakt.server.js')).pollLive(action.userId,action.connectionId);});
  register('trakt.checkin',async action=>{if(action.connectionId)await (await import('#lib/social/trakt.server.js')).deliverCheckin(action.userId,action.connectionId,v.parse(uuid,action.payload.checkinId));});
  register('seerr.manage', executeSeerrManagement);
  register('seerr.report', async (action) => (await import('#lib/reports/seerr.server.js')).executeReport(action));
  register('trakt.list-delete', async (action) => {
    if (!action.connectionId)
      throw new PermanentActionError('The Trakt connection is unavailable.');
    const { adapter, sync } = await getTrakt(action.userId, action.connectionId, 'export', 'lists');
    if (sync.lists) {
      let externalId =
        typeof action.payload.externalId === 'string' ? action.payload.externalId : undefined;
      if (!externalId && typeof action.payload.listId === 'string') {
        const reference = `Coast reference: ${action.payload.listId}`;
        externalId = (await adapter.lists())
          .find((list) => list.description?.split('\n').includes(reference))
          ?.ids.trakt.toString();
      }
      if (externalId) await adapter.deleteList(externalId);
    }
  });
  register('trakt.progress', async (action) => {
    if (!action.connectionId)
      throw new PermanentActionError('The Trakt connection is unavailable.');
    const { executeProgressExport } = await import('#lib/sync/trakt-export.server.js');
    return executeProgressExport(action.userId, action.connectionId, action.payload);
  });
  register('seerr.sync', async (action) => {
    if (!action.connectionId)
      throw new PermanentActionError('The Seerr connection is unavailable.');
    const { instance } = await connectionFor(action.userId, action.connectionId, 'seerr');
    await refreshRequests(action.userId, instance.id, {connectionId:action.connectionId,accountGeneration:action.accountGeneration!});
    if (await (await import('#lib/server/automations/rounds.server.js')).roundOn('follows'))
      await (await import('./seerr/follows.server')).askNewSeasons(action.userId, instance.id);
  });
  register('history.remove', async (action) => {
    if (!action.connectionId) throw new PermanentActionError('The connection is unavailable.');
    const { executeHistoryRemoval } = await import('#lib/sync/history-removal.server.js');
    await executeHistoryRemoval(action.userId, action.connectionId, action.payload);
  });
  register('trakt.collection-review',async action=>{
    if(!action.connectionId)throw new PermanentActionError('The connection is unavailable.');
    const {executeProjectionReview}=await import('#lib/collection/projection.server.js');await executeProjectionReview(action.userId,action.connectionId,action.payload);
  });
  for(const kind of ['trakt.collection-project','trakt.collection-cleanup'])register(kind,async action=>{
    if(!action.connectionId)throw new PermanentActionError('The connection is unavailable.');
    const {executeProjection}=await import('#lib/collection/projection.server.js');await executeProjection(action.userId,action.connectionId,kind.endsWith('cleanup')?action.payload:undefined);
  });
  register('jellyfin.reconcile',async action=>{
    if(!action.connectionId)throw new PermanentActionError('The connection is unavailable.');
    const {connection}=await connectionFor(action.userId,action.connectionId,'jellyfin');
    if(connection.settings.reconcileTracking!==true)return;
    const {executeJellyfinUserState}=await import('#lib/sync/jellyfin.server.js');return executeJellyfinUserState(action.userId,action.connectionId,action.payload);
  });
  register('jellyfin.user-state', async (action) => {
    if (!action.connectionId)
      throw new PermanentActionError('The Jellyfin connection is unavailable.');
    const { executeJellyfinUserState } = await import('#lib/sync/jellyfin.server.js');
    return executeJellyfinUserState(action.userId, action.connectionId, action.payload);
  });
  register('jellyfin.scrobble', async (action) => {
    if (!action.connectionId)
      throw new PermanentActionError('The playback connection is unavailable.');
    const { executeJellyfinScrobble } = await import('#lib/sync/jellyfin.server.js');
    await executeJellyfinScrobble(action.userId, action.connectionId, action.payload);
  });
  register('trakt.scrobble', async (action) => {
    if (!action.connectionId)
      throw new PermanentActionError('The Trakt connection is unavailable.');
    const { executeLiveScrobble } = await import('#lib/sync/trakt-export.server.js');
    return executeLiveScrobble(action.userId, action.connectionId, action.payload);
  });
  register('jellyfin.library', async (action) => {
    if (!action.connectionId)
      throw new PermanentActionError('The Jellyfin connection is unavailable.');
    const { scanJellyfinLibrary } = await import('#lib/sync/jellyfin.server.js');
    let stage = 'connection';
    try {
      const result = await scanJellyfinLibrary(
        action.userId,
        action.connectionId,
        action.payload.full !== false,
        (next) => {
          stage = next;
        }
      );
      return { checked: result.checked };
    } catch (error) {
      tagDiagnosticStage(error, stage, {fallback:true});
      throw error;
    }
  });
  register('jellyfin.bootstrap', async (action) => {
    if (!action.connectionId) throw new PermanentActionError('The Jellyfin connection is unavailable.');
    const { bootstrapJellyfinUser } = await import('#lib/sync/jellyfin.server.js');
    let stage = 'connection';
    try {
      const createdAt = typeof action.payload.createdAt === 'string' ? action.payload.createdAt : undefined;
      const result = await bootstrapJellyfinUser(action.userId, action.connectionId, next => { stage = next; }, undefined, createdAt);
      const deferred = 'deferred' in result ? result.deferred : 0;
      // Finish the bootstrap job and release its worker/account lane. A separate
      // background job completes availability without delaying another user joining.
      if (!deferred) await enqueueAction({userId: action.userId, connectionId: action.connectionId, kind: 'jellyfin.sync', purpose: 'scheduled', payload: {}, compactionKey: 'jellyfin.sync'});
      return { checked: result.checked, deferred };
    }
    catch (error) { tagDiagnosticStage(error, stage, {fallback:true}); throw error; }
  });
  register('jellyfin.sync', async action => {
    if (!action.connectionId) throw new PermanentActionError('The Jellyfin connection is unavailable.');
    const {syncJellyfinUser} = await import('#lib/sync/jellyfin.server.js');
    let stage = 'connection';
    try {
      const result = await requestPriority.run(3, () => syncJellyfinUser(action.userId, action.connectionId!, next => {stage = next;}));
      return {checked: result.checked};
    } catch (error) {tagDiagnosticStage(error, stage, {fallback:true}); throw error;}
  });
  register('trakt.import', async (action) => {
    if (!action.connectionId)
      throw new PermanentActionError('The Trakt connection is unavailable.');
    const { importTrakt } = await import('#lib/sync/trakt-import.server.js');
    const result=await importTrakt(action.userId, action.connectionId, action.payload.initialImport === true && action.payload.includeLists === true ? 'initial' : 'tracking');
    const {imported, ...details} = result;
    return {applied:imported, ...details};
  });
  register('trakt.lists-import', async (action) => {
    if (!action.connectionId) throw new PermanentActionError('The Trakt connection is unavailable.');
    const { importTrakt } = await import('#lib/sync/trakt-import.server.js');
    const result=await importTrakt(action.userId, action.connectionId, 'lists');
    const {imported, ...details} = result;
    return {applied:imported, ...details};
  });
  register('trakt.list-export', async (action) => {
    if (!action.connectionId)
      throw new PermanentActionError('The Trakt connection is unavailable.');
    const { executeTraktListExport } = await import('#lib/sync/trakt-lists.server.js');
    return executeTraktListExport(action.userId, action.connectionId, action.payload);
  });
  register('trakt.export', async (action) => {
    if (!action.connectionId)
      throw new PermanentActionError('The Trakt connection is unavailable.');
    if(action.payload.category==='history' && action.payload.backfill===true && !action.payload.previewId)
      throw new PermanentActionError('Preview Coast history for this Trakt destination before backfilling.');
    const { executeTraktExport } = await import('#lib/sync/trakt-export.server.js');
    return executeTraktExport(action.userId, action.connectionId, action.payload);
  });
  register('seerr.request', executeSeerrRequest);
}
