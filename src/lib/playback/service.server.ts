import { noteNear } from '#lib/social/near.server.js';
import {classifyCredits,creditsFromChapters,type PlaybackSegment,type PlaybackChapter} from './credits';
import {providerCache} from '#lib/server/utils/provider-cache.js';
import { homePlaybackBudget } from '#lib/sharing/home-budget.server.js';
import {providerVideoCrop} from './provider-crop.server';
import {namedEdition} from '#lib/media/editions.js';
import { requireEnabledCategory } from '#lib/server/experimental.js';
import { lockFeaturePolicyInTransaction, requireFeature, requireFeatureInTransaction } from '#lib/server/features.js';
import { ProviderQueueBusyError, requestPriority } from '#lib/server/security/request-priority.js';
import { playbackLimits, sharedResourcePath, minimumSharedBitrate, finishBy } from '#lib/sharing/policy.js';
import {h264Level,hevcLevel,vrchatMaximumBitrate,type VrchatVideoCodec} from '#lib/sharing/vrchat-profile.js';
import {playbackArtwork,playbackBackground} from '#lib/media/artwork.js';
import { acceptedPlayedTime, listenReached, videoPlaybackMinimum, videoCompletionReached } from './listening';
import { recordMusicListen } from '#lib/music/persistence.server.js';
import { correlationId } from '#lib/diagnostics.js';
import { sequenceContextSchema } from '#lib/media/sequence.js';
import { sequenceEntries } from '#lib/core/lists/sequence.server.js';
import { rewatchBoundary, rewatchFields } from '#lib/core/tracking/rewatch.server.js';
import { mediaViews } from '#lib/server/queries/media.js';
import * as v from 'valibot';
import { and, eq, gt, inArray, isNull, ne, sql } from 'drizzle-orm';
import { getDb, type Database } from '#lib/server/db/index.js';
import {
  availability,
  episodes,
  providerItems,
  media,
  musicWorks, musicProgress,
  playbackSessions,
  trackingEvents,
  trackingState,
  editionProgress,
  users,
  providerConnections,
  providerInstances,
  subtitlePreferences,
} from '#lib/server/db/schema.js';
import { getJellyfin } from '#lib/providers/jellyfin/connection.server.js';
import { instanceFetchConfig, instanceServerUrl } from '#lib/providers/instances.server.js';
import { jellyfinAuthorization } from '#lib/providers/jellyfin/adapter.server.js';
import { encryptCredential, decryptCredential } from '#lib/server/security/credentials.js';
import { ProviderHttpError, secureProviderFetch } from '#lib/server/security/provider-fetch.js';
import { AppError } from '#lib/server/security/errors.js';
import { logDiagnostic, classifyFailure, context, diagnosticErrorCode } from '#lib/server/diagnostics/index.js';
import { watchedApart } from '#lib/core/tracking/apart.server.js';
import { mixHeard, mixPlace } from '#lib/mix/service.server.js';
import { trackInTransaction } from '#lib/core/tracking/service.server.js';
import {
  enqueueTraktChangeInTransaction,
  enqueuePlaybackActionsInTransaction,
} from '#lib/sync/changes.server.js';
import { newStream } from './clock.server';
import { streamPiece } from './synced/transcodes.server';
import { comparePlaybackPlans, planPlayback, type PlaybackPlan } from './planning';
import type { PlaybackView } from '#lib/ui/types.js';
import { subtitlePath, subtitleTrack, textSubtitle } from './subtitles';
import { audioChannelCounts, audioLanguage, defaultAudioTrack, originalAudioTrack, qualityStreamPath, requiresQualityEncoding, videoHeights } from './quality';

const uuid = v.pipe(v.string(), v.uuid());
const seconds = v.pipe(v.number(), v.finite(), v.minValue(0), v.maxValue(2592000));
const browserSchema = v.object({
  containers: v.array(v.picklist(['mp4', 'm4v', 'webm', 'mov', 'mkv', 'ts', 'mp3', 'flac', 'ogg', 'opus', 'aac', 'm4a', 'wav'])),
  videoCodecs: v.array(v.picklist(['h264', 'hevc', 'vp8', 'vp9', 'av1'])),
  audioCodecs: v.array(v.picklist(['aac', 'mp3', 'opus', 'vorbis', 'flac', 'ac3', 'eac3'])),
  nativeHls: v.boolean(),
  hlsJs: v.boolean(),
  maxBitrate: v.optional(v.pipe(v.number(), v.minValue(100000), v.maxValue(1000000000))),
  maxWidth: v.optional(v.pipe(v.number(), v.minValue(320), v.maxValue(16384))),
});
const playbackInput = v.object({
  mediaId: uuid,
  sequence: v.optional(sequenceContextSchema),
  sourceId: v.optional(v.string()),
  fallbackSessionId: v.optional(uuid),
  reconfigureSessionId: v.optional(uuid),
  reconfigurePosition: v.optional(seconds),
  edition: v.optional(v.string()),
  editionName:v.optional(v.pipe(v.string(),v.minLength(1),v.maxLength(500))),
  expectedDuration: v.optional(v.pipe(v.number(),v.minValue(0.01),v.maxValue(604800))),
  fromStart: v.optional(v.boolean(), false),
  /** It plays as what is on in their own mix. */
  mix: v.optional(v.boolean(), false),
  subtitleIndex: v.optional(v.number()),
  subtitleSourceId: v.optional(v.pipe(v.string(), v.minLength(1), v.maxLength(500))),
  quality: v.optional(v.strictObject({
    mode: v.optional(v.picklist(['direct', 'transcode'])),
    maxHeight: v.optional(v.picklist(videoHeights)),
    maxBitrate: v.optional(v.pipe(v.number(), v.integer(), v.minValue(500000), v.maxValue(1000000000))),
    audioTrack: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(10000))),
    audioChannels: v.optional(v.picklist(audioChannelCounts)),
    videoCodec: v.optional(v.picklist(['h264', 'hevc'])),
    audioCodec: v.optional(v.picklist(['aac', 'ac3', 'eac3'])),
  })),
  browser: browserSchema,
});
async function getPlaybackSourceOptions(userId: string, mediaId: string) {
  const rows = await getDb()
    .select({ source: availability, provider: providerInstances.name })
    .from(availability)
    .innerJoin(providerConnections, eq(providerConnections.id, availability.connectionId))
    .innerJoin(providerInstances, eq(providerInstances.id, providerConnections.instanceId))
    .where(
      and(
        eq(availability.userId, userId),
        eq(availability.mediaId, mediaId),
        eq(availability.state, 'available'),
        eq(providerConnections.status, 'connected'),
        eq(providerInstances.enabled, true)
      )
    );
  return rows.map(({ source: row, provider }) => ({
    id: row.id,
    label: [
      provider,
      row.height ? `${row.height}p` : row.container || 'Original',
      row.videoCodec?.toUpperCase(),
      row.bitrate ? `${Math.round(row.bitrate / 1000000)} Mbps` : null,
    ]
      .filter(Boolean)
      .join(' · '),
    edition: row.edition || undefined,
  }));
}
/** Resolve upstream URLs only inside this item's Jellyfin video namespace. */
export function playbackResourcePath(
  baseUrl: string,
  itemId: string,
  reference: string,
  parentPath?: string,
  mediaType: 'audio' | 'video' = 'video',
  publicBaseUrl?: string
) {
  const base = new URL(baseUrl);
  const prefix = base.pathname.replace(/\/$/, '');
  const parent = new URL(`${base.origin}${prefix}/${(parentPath || '').replace(/^\//, '')}`);
  let url = new URL(reference, parent);
  if (url.username || url.password || url.hash)
    throw new Error('Jellyfin returned an unsafe playback resource.');
  // Only the two administrator-verified addresses may name this upstream. Rebase
  // absolute/public-prefix resources onto the server route before item validation.
  if (publicBaseUrl && (/^(?:https?:)?\/\//i.test(reference) || reference.startsWith('/'))) {
    const roots = [base, new URL(publicBaseUrl)].sort((a,b) => b.pathname.length-a.pathname.length);
    const rooted = reference.startsWith('/') && !reference.startsWith('//');
    const root = roots.find(root => (url.origin === root.origin || rooted) &&
      url.pathname.startsWith(`${root.pathname.replace(/\/$/, '')}/`));
    if (root) {
      const relative = url.pathname.slice(root.pathname.replace(/\/$/, '').length);
      url = new URL(`${base.origin}${prefix}${relative}${url.search}${url.hash}`);
    }
  }
  if (url.origin !== base.origin || url.username || url.password || url.hash)
    throw new Error('Jellyfin returned an unsafe playback resource.');
  let path = url.pathname;
  if (prefix) {
    if (!path.startsWith(`${prefix}/`))
      throw new Error('The playback resource escaped its server path.');
    path = path.slice(prefix.length);
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    throw new Error('Invalid playback path.');
  }
  // Jellyfin serializes item IDs without hyphens in its catalogue and with hyphens
  // in transcoding URLs. Only normalize complete GUIDs, never arbitrary path IDs.
  const normalizeId = (value: string) =>
    /^(?:[a-f0-9]{32}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i.test(value)
      ? value.replaceAll('-', '').toLowerCase()
      : value.toLowerCase();
  const resourceItemId = (mediaType==='audio'?/^\/audio\/([^/]+)\//i:/^\/videos\/([^/]+)\//i).exec(decoded)?.[1];
  if (
    !resourceItemId ||
    normalizeId(resourceItemId) !== normalizeId(itemId) ||
    decoded.includes('..') ||
    decoded.includes('\\') ||
    /[\r\n\0]/.test(decoded)
  )
    throw new Error('This resource does not belong to the playback item.');
  url.searchParams.delete('api_key');
  url.searchParams.delete('ApiKey');
  url.searchParams.delete('apiKey');
  return `${path}${url.search}`;
}

/** Normalize PlaybackInfo resources for the same verified Jellyfin instance used by playback. */
export function jellyfinPlaybackResource(instance: Parameters<typeof instanceServerUrl>[0], itemId: string,
  upstream: string, mediaType: 'audio' | 'video' = 'video') {
  const serverUrl = instanceServerUrl(instance);
  const serverPath = new URL(serverUrl).pathname;
  const publicPrefix = new URL(instance.baseUrl).pathname.replace(/\/$/, '');
  const reference = upstream.startsWith('/') && serverPath !== '/' && !upstream.startsWith(serverPath) &&
    !(publicPrefix && upstream.startsWith(`${publicPrefix}/`))
    ? `${serverPath.replace(/\/$/, '')}${upstream}` : upstream;
  return playbackResourcePath(serverUrl, itemId, reference, undefined, mediaType, instance.baseUrl);
}

/** Confirm the selected stream responds under the same account and URL policy as playback. */
export async function probeJellyfinVideo(
  ownerId: string, { instance, connection }: Awaited<ReturnType<typeof getJellyfin>>,
  itemId: string, plan: PlaybackPlan, signal: AbortSignal,
) {
  const { accessToken } = v.parse(v.object({ accessToken: v.string() }), JSON.parse(await decryptCredential(connection.credentials!)));
  const upstream = plan.useHls ? plan.source.transcodingUrl! : `/Videos/${itemId}/stream?${new URLSearchParams({
    static: 'true', MediaSourceId: plan.source.id,
  })}`;
  const path = jellyfinPlaybackResource(instance, itemId, upstream);
  const response = await secureProviderFetch(await instanceFetchConfig(instance), path, {
    method: 'HEAD', headers: { Authorization: jellyfinAuthorization(ownerId, accessToken) }, signal,
  }, { maxBytes: 128 * 1024 ** 3 });
  const type = response.headers.get('content-type')?.split(';')[0].toLowerCase() ?? '';
  if (response.ok && response.status !== 204 && (plan.useHls ? /mpegurl/.test(type) : /^(video\/|application\/(octet-stream|mp4)$)/.test(type)))
    return 'ready';
  return response.ok || response.status === 404 || response.status === 410 ? 'pending' : 'unknown';
}
export async function playbackResourceUrl(sessionId: string, path: string, expiresAt: Date) {
  const token = await encryptCredential(
    JSON.stringify({ sessionId, path, expiresAt: expiresAt.getTime() })
  );
  return `/api/v1/playback/${sessionId}/stream?resource=${encodeURIComponent(token)}`;
}
type PlaybackShare = {id:string;viewerId:string;connectionId:string;linkEnds:Date;sourceId?:string;maxBitrate:number;vrchatCodec?:VrchatVideoCodec};
function managedPlaybackFence(userId:string,workId:string,connectionId?:string,itemId?:string|null) {
  return sql`exists(select 1 from coast_managed_catalogue(${userId}::uuid) c
    join availability a on a.connection_id=c.connection_id and a.user_id=${userId}
    where a.media_id=${workId} and a.state='available' and coast_managed_observation(a.source,a.verified_at,c.access_after)
      and (${connectionId??null}::uuid is null or a.connection_id=${connectionId??null}::uuid)
      and (${itemId??null}::uuid is null or a.provider_item_id=${itemId??null}::uuid)
      and coast_home_item_allowed(${userId}::uuid,a.connection_id,a.provider_item_id))`;
}
async function managedPlaybackAccess(userId:string,workId:string,connectionId?:string,itemId?:string|null) {
  const [allowed]=await getDb().execute<{available:boolean}>(sql`select ${managedPlaybackFence(userId,workId,connectionId,itemId)} as available`);
  return !!allowed?.available;
}

export async function startPlayback(userId: string,input: unknown,
  share?: PlaybackShare, signal?:AbortSignal, atHome=false) {
  const started = performance.now();
  try {
    return await requestPriority.run(0, () => preparePlayback(userId, input, share, signal, atHome));
  } catch (error) {
    const failure = classifyFailure(signal?.aborted ? signal.reason : error);
    const status = error instanceof AppError ? error.status : undefined;
    const level = failure === 'aborted' ? 'debug' : status && status < 500 ? 'warn' : 'error';
    void logDiagnostic(level, 'playback.failed', {
      requestAction: 'prepare', status, failure, errorCode: diagnosticErrorCode(error),
      durationMs: performance.now() - started,
    });
    throw error;
  }
}
export async function verifyPlaybackResume(userId: string, sessionId: string, finished=false) {
  const policy = await requireFeature(userId, 'playback');
  const [session] = await getDb().select({
    mediaType: playbackSessions.mediaType, mediaId: playbackSessions.mediaId, sequence: playbackSessions.sequence,
    connectionId: playbackSessions.connectionId, itemId: playbackSessions.providerItemId,
    accountGeneration:playbackSessions.accountGeneration,durationSeconds:playbackSessions.durationSeconds,state:playbackSessions.state,
  }).from(playbackSessions)
    .innerJoin(providerConnections, eq(providerConnections.id, playbackSessions.connectionId))
    .innerJoin(providerInstances, eq(providerInstances.id, providerConnections.instanceId))
    .where(and(eq(playbackSessions.id, sessionId), eq(playbackSessions.userId, userId),
      isNull(playbackSessions.shareId), finished?undefined:ne(playbackSessions.state, 'stopped'), gt(playbackSessions.expiresAt, new Date()),
      eq(providerConnections.userId, userId), eq(providerConnections.status, 'connected'), eq(providerInstances.enabled, true),
      eq(providerConnections.accountGeneration, playbackSessions.accountGeneration))).limit(1);
  if (!session) throw new AppError(404, 'This playback session is no longer available.');
  requireEnabledCategory(policy, session.mediaType === 'audio' ? 'music' : 'screen');
  if (policy.libraryOnly && !await managedPlaybackAccess(userId, session.mediaId, session.connectionId, session.itemId))
    throw new AppError(404, 'This title is unavailable in your library.');
  return session;
}
type PlaybackMarkers={segments:PlaybackSegment[];chapters?:PlaybackChapter[];/** Its server answered both. */ complete:boolean};
// Only provider marker metadata is cached, never tracking or library admission. What was not answered is asked again.
const markerCache=providerCache<PlaybackMarkers>(128,60_000,({complete})=>complete);
// Requests to one server go one after the other, so a scan or a crop can hold this one up for a while.
const markerReadMs=20_000,markerReportMs=750;
async function optionalMarkerRead<T>(read:()=>Promise<T>,signal:AbortSignal):Promise<T|undefined>{
  return Promise.race([Promise.resolve().then(read).catch(()=>undefined),new Promise<undefined>(resolve=>signal.addEventListener('abort',()=>resolve(undefined),{once:true}))]);
}
async function readPlaybackMarkers(session:Awaited<ReturnType<typeof verifyPlaybackResume>>,userId:string):Promise<PlaybackMarkers>{
  const [item]=await getDb().select({externalId:providerItems.externalId}).from(providerItems).where(eq(providerItems.id,session.itemId));
  if(!item)return {segments:[],complete:true};
  try{
    const {adapter,connection}=await getJellyfin(userId,session.connectionId);
    const signal=AbortSignal.timeout(markerReadMs);
    const [segments,chapters]=await Promise.all([
      // A server from before it knew of any says 404.
      optionalMarkerRead(()=>adapter.mediaSegments(item.externalId,signal).catch(cause=>{if(cause instanceof ProviderHttpError&&cause.status===404)return [];throw cause;}),signal),
      optionalMarkerRead(()=>adapter.playbackChapters(item.externalId,connection.externalUserId!,signal),signal),
    ]);
    // A server that did not answer may still have marked them, so only its answer lets a chapter stand in.
    return {segments:segments?creditsFromChapters(session.durationSeconds??0,segments,chapters):[],chapters,complete:!!segments&&!!chapters};
  }catch{return {segments:[],complete:false};} // Optional provider evidence must never prevent a progress save.
}
/** `waitMs`: how long whoever asks can wait. The read goes on, for the next one who asks. */
async function trustedPlaybackMarkers(userId:string,sessionId:string,{finished=false,waitMs}:{finished?:boolean;waitMs?:number}={}){
  const session=await verifyPlaybackResume(userId,sessionId,finished);
  if(session.mediaType==='audio'||session.state==='stopped')return {...session,segments:[],chapters:undefined,complete:true};
  const key=[userId,sessionId,session.connectionId,session.accountGeneration,session.itemId,session.durationSeconds].join(':');
  const read=markerCache(key,()=>readPlaybackMarkers(session,userId));
  const markers=waitMs===undefined?await read:await optionalMarkerRead(()=>read,AbortSignal.timeout(waitMs))??{segments:[],chapters:undefined,complete:false};
  return {...session,...markers};
}
export async function playbackSegments(userId:string,sessionId:string,_signal?:AbortSignal){
  const {segments,chapters,complete}=await trustedPlaybackMarkers(userId,sessionId);
  return {segments,chapters,complete};
}
async function preparePlayback(
  userId: string,
  input: unknown,
  share?: PlaybackShare,
  signal?: AbortSignal,
  atHome = false,
  /** Its part of the bandwidth leaves nothing to play, so it plays without one. */
  whole = false
): Promise<PlaybackView & { defaultSubtitleIndex: number | null; subtitlePrompt: boolean }> {
  signal?.throwIfAborted();
  const started = performance.now();
  void logDiagnostic('debug', 'playback.start');
  const data = v.parse(playbackInput, input),
    config = await requireFeature(userId, 'playback');
  const restricted = config.libraryOnly;
  if (restricted && (share || data.sequence || !await managedPlaybackAccess(userId,data.mediaId)))
    throw new AppError(404,'This title is unavailable in your library.');
  const [screen] = await getDb().select().from(media).where(eq(media.id,data.mediaId));
  const [music] = screen ? [] : await getDb().select().from(musicWorks).where(eq(musicWorks.id,data.mediaId));
  const item=screen??(music?{...music,runtimeMinutes:(music.durationSeconds??0)/60}:undefined);
  const mediaType=music?'audio':'video';
  if(!item || !['movie','episode','track'].includes(item.kind))throw new Error('Choose a movie, episode or track to play.');
  requireEnabledCategory(config, music?'music':'screen');
  if(music && !config.experimentalMusic)throw new Error('Music is disabled by the administrator.');
  const chosen = data.quality;
  let quality = chosen;
  if ((quality || data.reconfigureSessionId) && (share || music || data.fallbackSessionId))
    throw new AppError(400, 'Playback quality is available for personal video playback.');
  if (quality?.mode === 'direct' && requiresQualityEncoding(quality))
    throw new AppError(400, 'Direct play cannot use video or audio encoding overrides.');
  if (requiresQualityEncoding(quality) && !config.allowTranscoding)
    throw new AppError(403, 'Transcoding is disabled by the administrator.');
  if ((quality?.videoCodec && !data.browser.videoCodecs.includes(quality.videoCodec)) ||
      (quality?.audioCodec && !data.browser.audioCodecs.includes(quality.audioCodec)))
    throw new AppError(400, 'This device does not support the selected encoding.');
  const sequenceEntry = data.sequence
    ? (await sequenceEntries(userId, data.sequence)).find(
        (entry) => entry.entryId === data.sequence!.entryId && entry.mediaId === item.id
      )
    : undefined;
  if (data.sequence && !sequenceEntry) throw new Error('This sequence entry no longer exists.');
  let fallback: typeof playbackSessions.$inferSelect | undefined;
  if (data.fallbackSessionId) {
    if (share) throw new AppError(403, 'Shared playback uses its selected source.');
    [fallback] = await getDb().select().from(playbackSessions).where(and(
      eq(playbackSessions.id, data.fallbackSessionId), eq(playbackSessions.userId, userId),
      eq(playbackSessions.mediaId, item.id), isNull(playbackSessions.shareId),
      eq(playbackSessions.state, 'stopped'), isNull(playbackSessions.endedBy), gt(playbackSessions.expiresAt, new Date())
    ));
    if (!fallback?.durationSeconds) throw new AppError(409, 'The previous playback session cannot be resumed.');
  }
  const [previous] = data.reconfigureSessionId ? await getDb().select().from(playbackSessions).where(and(
    eq(playbackSessions.id, data.reconfigureSessionId), eq(playbackSessions.userId, userId),
    eq(playbackSessions.mediaId, item.id), eq(playbackSessions.mediaType, 'video'), isNull(playbackSessions.shareId),
    ne(playbackSessions.state, 'stopped'), gt(playbackSessions.expiresAt, new Date()),
  )).limit(1) : [];
  if (data.reconfigureSessionId && !previous) throw new AppError(409, 'This playback session cannot change video.');
  const replaced = previous ?? fallback, mixed = replaced?.mix ?? data.mix;
  if (data.mix && (share || data.sequence || music)) throw new AppError(400, 'A mix only plays by itself.');
  const mixAt = data.mix && !replaced ? await mixPlace(getDb(), userId, item.id) : undefined;
  if (data.mix && !replaced && !mixAt) throw new AppError(409, 'Something else is on in your mix now.');
  const expectedDuration = fallback?.durationSeconds ?? data.expectedDuration;
  const fallbackEdition = fallback && namedEdition(fallback.edition, item.title).value;
  const available = await getDb()
    .select({ availability, providerItem: providerItems })
    .from(availability)
    .innerJoin(providerItems, eq(providerItems.id, availability.providerItemId))
    .where(
      and(
        eq(availability.userId, userId),
        eq(availability.mediaId, data.mediaId),
        eq(availability.state, 'available'),
        restricted ? sql`exists(select 1 from coast_managed_catalogue(${userId}::uuid) c
          where c.connection_id=${availability.connectionId} and c.instance_id=${providerItems.instanceId}
          and coast_managed_observation(${availability.source},${availability.verifiedAt},c.access_after)
          and coast_home_item_allowed(${userId}::uuid,c.connection_id,${providerItems.id}))` : undefined
      )
    );
  const rows = available.filter(
    (row) =>
      (!share || row.availability.connectionId === share.connectionId) &&
      (!previous || data.edition !== undefined || row.availability.connectionId === previous.connectionId && row.providerItem.id === previous.providerItemId) &&
      (!data.sourceId ||
        row.availability.id === data.sourceId ||
        row.availability.sourceId === data.sourceId) &&
      (data.edition === undefined || (row.availability.edition ?? '') === data.edition) &&
      (data.editionName===undefined||namedEdition(row.availability.edition,item.title)?.value===data.editionName)
  );
  if (!rows.length) {
    void logDiagnostic('info', 'playback.failed', {
      stage: 'source-negotiation', provider: 'jellyfin', mediaType,
      sourceFailure: available.length ? 'selected-version' : 'no-library-source', status: 404,
    });
    throw new AppError(404, 'This title is no longer available from your connected sources.', 'playback_source_unavailable');
  }
  const candidates: {
    row: (typeof rows)[number];
    plan: PlaybackPlan;
    duration: number;
    playSessionId?: string;
    instance: Awaited<ReturnType<typeof getJellyfin>>['instance'];
    accountGeneration: string;
    adapter: Awaited<ReturnType<typeof getJellyfin>>['adapter'];
    originalAudio: boolean;
    automaticAudioIndex?: number;
  }[] = [];
  const queried = new Set<string>();
  const useAutomaticAudio = !!screen && !share && quality?.audioTrack === undefined;
  const [account] = await getDb().select({
    settings: users.settings,
    originalLanguage: useAutomaticAudio ? sql<string | null>`case when ${users.settings}->>'preferOriginalAudio' is distinct from 'false' then (
      select raw#>>'{facts,originalLanguage}' from metadata_snapshots
      where media_id in (${item.id}, (select show_id from episodes where media_id=${item.id}))
        and provider in ('tmdb', 'trakt') and raw#>>'{facts,originalLanguage}' ~* '^[a-z]{2,3}([_-][a-z0-9]+)*$'
        and lower(raw#>>'{facts,originalLanguage}') not in ('und', 'zxx', 'mul')
      order by (media_id=${item.id}) desc, (provider='tmdb') desc, updated_at desc limit 1
    ) end` : sql<null>`null`,
  }).from(users).where(eq(users.id,userId));
  const preferences = account?.settings ?? {};
  const preferOriginalAudio = useAutomaticAudio && preferences.preferOriginalAudio !== false;
  const personalBitrate = playbackLimits(config.maxBitrateMbps, preferences).personal;
  const household = config.homeOwnerId ? await homePlaybackBudget(config.homeOwnerId,config.maxBitrateMbps) : undefined;
  if (household && household.profile < minimumSharedBitrate)
    throw new AppError(429,'The home’s shared bitrate is too low for another profile. Ask the owner to raise it.');
  const bitrateLimit = Math.min(household?.profile ?? Infinity, config.managedBitrate ?? Infinity, personalBitrate,
    data.browser.maxBitrate ?? Infinity, previous?.bitrateCeiling ?? Infinity);
  if (quality?.maxBitrate && quality.maxBitrate > bitrateLimit) throw new AppError(403, 'This bitrate exceeds your playback limit.');
  const ownLimit = Math.min(bitrateLimit, quality?.maxBitrate ?? Infinity);
  const known = Math.max(0, ...rows.map(row => row.availability.bitrate ?? 0)) || 20_000_000;
  // What an automation leaves for this stream, when one shares the bandwidth. It isn't a limit of theirs, so what they chose stays chosen.
  const part = music || share || whole ? undefined : await (await import('#lib/server/automations/bandwidth.server.js'))
    .partFor({ person: userId, title: item.id, wants: Math.min(known, ownLimit), home: atHome, on: !!replaced });
  if (part !== undefined && part < known && quality?.mode === 'direct' && config.allowTranscoding) quality = { ...quality, mode: undefined };
  const maximum = Math.min(ownLimit, share?.maxBitrate ?? Infinity,
    share?.vrchatCodec ? vrchatMaximumBitrate : Infinity, fallback?.maxBitrate ?? Infinity, part ?? Infinity);
  if(share&&maximum<minimumSharedBitrate)throw new Error('Shared playback requires a bitrate limit of at least 0.5 Mbps.');
  const providerDeviceId = share ? crypto.randomUUID() : userId;
  const playbackPolicy = {
    delivery: share || config.playbackDelivery === 'relay-only' ? 'relay-only' as const : 'allow-direct' as const,
    maxBitrate: maximum,
    allowTranscoding: config.allowTranscoding,
  };
  const negotiationStarted = performance.now();
  const playbackChange = share ? 'shared' : previous ? 'reconfigure' : fallback ? 'fallback' : 'start';
  let providerBusy: ProviderQueueBusyError | undefined;
  let providerFailed = false;
  let providerInterrupted = false;
  const sourceFailures = new Set<'no-provider-source' | 'selected-version' | 'duration' | 'device-policy'>();
  for (const row of rows) {
    signal?.throwIfAborted();
    const key = `${row.availability.connectionId}:${row.providerItem.id}`;
    if (queried.has(key)) continue;
    queried.add(key);
    try {
      const { adapter, connection, instance } = await getJellyfin(
        userId,
        row.availability.connectionId
      );
      if (previous && data.edition === undefined && connection.accountGeneration !== previous.accountGeneration) {
        sourceFailures.add('selected-version');
        continue;
      }
      await adapter.identity(instance.serverIdentity || undefined,signal);
      signal?.throwIfAborted();
      const info = await adapter.playbackInfo(
        row.providerItem.externalId,
        connection.externalUserId!,
        data.browser,
        maximum,
        {shared:!!share?.vrchatCodec,vrchatCodec:share?.vrchatCodec,deviceId:providerDeviceId,signal,quality}
      );
      signal?.throwIfAborted();
      if (!info.sources.length) sourceFailures.add('no-provider-source');
      for (const source of info.sources) {
        if (previous && data.edition === undefined && source.id !== previous.sourceId ||
            data.subtitleSourceId && source.id !== data.subtitleSourceId || share?.sourceId && source.id !== share.sourceId) {
          sourceFailures.add('selected-version');
          continue;
        }
        const matchesItem = (candidate: typeof row) =>
          candidate.availability.connectionId === row.availability.connectionId &&
          candidate.providerItem.id === row.providerItem.id;
        const sourceRow = rows.find(candidate => matchesItem(candidate) && candidate.availability.sourceId === source.id) ??
          rows.find(candidate => matchesItem(candidate) && candidate.availability.sourceId === 'default');
        if (!sourceRow || fallbackEdition && namedEdition(sourceRow.availability.edition, item.title).value !== fallbackEdition ||
            fallback?.connectionId === sourceRow.availability.connectionId &&
            fallback.providerItemId === sourceRow.providerItem.id && fallback.sourceId === source.id) {
          sourceFailures.add('selected-version');
          continue;
        }
        const duration = source.durationSeconds || sourceRow.availability.durationSeconds || 0;
        const comparableDuration = duration || (fallback ? 0 : (item.runtimeMinutes || 0) * 60);
        if (expectedDuration !== undefined && (!comparableDuration || Math.abs(comparableDuration - expectedDuration) > 2)) {
          sourceFailures.add('duration');
          continue;
        }
        let plan: PlaybackPlan | undefined;
        let playSessionId = info.playSessionId;
        try {
          plan = planPlayback([share?.vrchatCodec ? {...source, directPlay: false, directStream: false} : source],
            data.browser, playbackPolicy, undefined, mediaType, quality);
        } catch { /* An alternate audio track may still be playable. */ }
        const original = preferOriginalAudio ? originalAudioTrack(source.streams, account?.originalLanguage) : undefined;
        const fileDefault = defaultAudioTrack(source.streams)?.index;
        const activeAudio = plan?.useHls ? source.defaultAudioStreamIndex ?? fileDefault : fileDefault;
        let originalAudio = !!(original && plan && original.index === activeAudio);
        let automaticAudioIndex: number | undefined;
        if (original && !originalAudio && (source.directStream || source.transcoding) &&
            (data.browser.nativeHls || data.browser.hlsJs)) {
          // Jellyfin only applies selection reliably when PlaybackInfo also identifies the exact media source.
          const selectedQuality = { ...quality, ...(!config.allowTranscoding ? { mode: 'direct' as const } : {}), audioTrack: original.index };
          try {
            const selected = await adapter.playbackInfo(row.providerItem.externalId, connection.externalUserId!,
              data.browser, maximum, { deviceId: providerDeviceId, signal, sourceId: source.id, quality: selectedQuality });
            const selectedSource = selected.sources.find(candidate => candidate.id === source.id);
            if (selectedSource) {
              plan = planPlayback([selectedSource], data.browser, playbackPolicy, undefined, mediaType, selectedQuality);
              playSessionId = selected.playSessionId;
              automaticAudioIndex = original.index;
              originalAudio = true;
            }
          } catch { signal?.throwIfAborted(); }
        }
        if (plan) candidates.push({ row: sourceRow, adapter, plan, duration, playSessionId, instance,
          accountGeneration: connection.accountGeneration, originalAudio, automaticAudioIndex });
        else {
          sourceFailures.add('device-policy');
        }
      }
    } catch (error) {
      signal?.throwIfAborted();
      if (error instanceof ProviderQueueBusyError) providerBusy ??= error;
      if (error instanceof AppError && error.code === 'playback_source_unavailable') {
        sourceFailures.add('no-provider-source');
        continue;
      }
      providerFailed = true;
      const failure = classifyFailure(error);
      providerInterrupted ||= failure === 'network' || failure === 'timeout' ||
        error instanceof ProviderHttpError && error.status >= 500;
      void logDiagnostic('warn', 'playback.failed', {
        stage: 'source-negotiation', provider: 'jellyfin', mediaType, playbackChange,
        failure, errorCode: diagnosticErrorCode(error),
      });
    }
  }
  const negotiationMs = performance.now() - negotiationStarted;
  signal?.throwIfAborted();
  candidates.sort((a, b) => Number(b.originalAudio) - Number(a.originalAudio) || comparePlaybackPlans(a.plan, b.plan));
  const best = candidates[0];
  if (!best && providerBusy) throw providerBusy;
  // What can't be made smaller plays as it is, rather than not at all.
  if (!best && part !== undefined && !providerInterrupted) return preparePlayback(userId, input, share, signal, atHome, true);
  if (!best) {
    if (providerInterrupted) throw new AppError(503, 'Coast could not check the connected playback sources. Try again shortly.');
    const fallbackMessage = fallback ? 'No other playable copy matches this version.' : data.expectedDuration !== undefined
      ? 'No accessible source matches the synced session edition and duration.'
      : undefined;
    const policyMessage = 'No available version can play on this device under the current playback policy.';
    if (providerFailed) throw new Error(fallbackMessage ?? policyMessage);
    const sourceFailure = sourceFailures.size === 1 ? sourceFailures.values().next().value : 'mixed';
    void logDiagnostic('info', 'playback.failed', {
      stage: 'source-negotiation', provider: 'jellyfin', mediaType, playbackChange,
      sourceFailure, status: 404, negotiationMs,
    });
    const message = fallbackMessage ?? (
      sourceFailure === 'no-provider-source' ? 'Jellyfin has no playable stream for this title.'
      : sourceFailure === 'selected-version' ? 'The selected playback version is no longer available.'
      : policyMessage);
    throw new AppError(404, message, 'playback_source_unavailable');
  }
  const { source } = best.plan;
  signal?.throwIfAborted();
  const query = new URLSearchParams({
    static: 'true',
    mediaSourceId: source.id,
    deviceId: userId,
    ...(best.playSessionId ? { playSessionId: best.playSessionId } : {}),
  });
  const upstream =
    best.plan.useHls
      ? source.transcodingUrl!
      : `/${mediaType==='audio'?'Audio':'Videos'}/${best.row.providerItem.externalId}/stream?${query}`;
  // PlaybackInfo paths can be absolute from the server's own origin or rooted below its reverse-proxy prefix.
  let streamPath = jellyfinPlaybackResource(best.instance, best.row.providerItem.externalId, upstream, mediaType);
  const streamQuality = best.automaticAudioIndex === undefined ? quality : { ...quality, audioTrack: best.automaticAudioIndex };
  if (streamQuality && best.plan.useHls) streamPath = qualityStreamPath(streamPath, streamQuality);
  if(share) {
    streamPath=sharedResourcePath(streamPath,{providerSessionId:best.playSessionId??crypto.randomUUID(),providerDeviceId,maxBitrate:maximum,mediaType,vrchatCodec:share.vrchatCodec});
    if(share.vrchatCodec){
      const video=source.streams.find(stream=>stream.type==='Video');
      if(video?.frameRate&&video.width&&video.height){
        const scale=Math.min(1,1920/video.width,1080/video.height);
        const path=new URL(streamPath,'http://resource.invalid');
        for(const key of [...path.searchParams.keys()])if(['level','h264-level','hevc-level'].includes(key.toLowerCase()))path.searchParams.delete(key);
        path.searchParams.set(`${share.vrchatCodec}-level`,(share.vrchatCodec==='h264'?h264Level:hevcLevel)(video.width*scale,video.height*scale,video.frameRate));
        streamPath=path.pathname+path.search;
      }
    }
  }
  const duration = best.duration || previous?.durationSeconds || (item.runtimeMinutes || 0) * 60;
  const handoffPosition = previous ? data.reconfigurePosition ?? previous.positionSeconds : fallback?.positionSeconds;
  let position = 0;
  if (handoffPosition !== undefined) {
    position = Math.min(handoffPosition, duration > 0 ? Math.max(0, duration - 0.1) : Infinity);
  } else if (mixAt) {
    position = mixAt.positionSeconds;
  } else if (!data.fromStart) {
    const [state] = await getDb()
      .select()
      .from(trackingState)
      .where(and(eq(trackingState.userId, userId), eq(trackingState.mediaId, item.id)));
    const [edition] = await getDb()
      .select()
      .from(editionProgress)
      .where(
        and(
          eq(editionProgress.userId, userId),
          eq(editionProgress.mediaId, item.id),
          eq(editionProgress.editionId, `${best.row.availability.connectionId}:${source.id}`)
        )
      );
    const [audioProgress]=music?await getDb().select().from(musicProgress).where(and(eq(musicProgress.userId,userId),eq(musicProgress.trackId,item.id))):[];
    const saved = audioProgress ?? edition ?? state;
    const [rewatch] = await getDb()
      .select({
        startedAt: rewatchBoundary(userId, sql`${item.id}::uuid`),
        progress: rewatchFields(userId, sql`${item.id}::uuid`).progress,
      })
      .from(trackingState)
      .where(and(eq(trackingState.userId, userId), eq(trackingState.mediaId, item.id)));
    const savedPosition = sequenceEntry
      ? sequenceEntry.watched
        ? 0
        : sequenceEntry.progress
      : rewatch?.startedAt
        ? rewatch.progress
        : (saved?.positionSeconds ?? 0);
    const savedDuration = saved?.durationSeconds || duration;
    // A new rewatch can have progress while canonical completion remains true. Older editions and
    // completed positions must still start at zero, including late ticks after the completion event.
    const newerThanCompletion =
      !state?.watched || !state.lastWatchedAt || (!!saved && saved.updatedAt >= state.lastWatchedAt);
    position = (sequenceEntry || newerThanCompletion) && savedPosition > 0 &&
      (!savedDuration || savedPosition / savedDuration < (mediaType === 'audio' ? 1 : 0.9))
        ? savedPosition : 0;
  }
  const expiresAt = share ? finishBy(share.linkEnds, duration) : new Date(Date.now() + 24 * 3600000);
  const sessionId=crypto.randomUUID();
  const subtitles = [];
  for (const subtitle of source.streams.filter(textSubtitle)) {
    const path = subtitlePath(best.row.providerItem.externalId, source.id, subtitle.index);
    subtitles.push({
      ...subtitleTrack(subtitle),
      url: await playbackResourceUrl(sessionId, path, expiresAt),
    });
  }

  const languages = preferences.subtitleLanguages || config.subtitleLanguages;
  const preferred = subtitles.find(
    (s) =>
      s.language &&
      languages.some((language) => audioLanguage(s.language) !== undefined && audioLanguage(s.language) === audioLanguage(language))
  );
  const always = preferences.subtitlesAlways ?? config.subtitleDefault === 'always';
  const missingOriginalAudio = preferOriginalAudio && !best.originalAudio &&
    (!!audioLanguage(account?.originalLanguage) || source.streams.some(s => s.type === 'Audio' && s.isOriginal));
  const enabled = always || config.subtitleDefault === 'preferred' || missingOriginalAudio;
  signal?.throwIfAborted();
  const artist = music?.artistNames.join(', ');
  const [[presentation], details, sources, initialCrop, [remembered]] = await Promise.all([
    mediaViews(userId, { ids: [item.id], limit: 1 }),
    playbackDetails([{ id: item.id, kind: item.kind, year: item.year, captionSubtitle: artist }]),
    getPlaybackSourceOptions(userId, item.id),
    mediaType === 'video' && !share?.vrchatCodec && (!previous || data.edition !== undefined)
      ? providerVideoCrop(best.adapter, best.row.providerItem.externalId, source, signal)
      : null,
    !share&&!restricted&&!fallback&&(!previous||data.edition!==undefined)&&subtitles.length>0&&data.subtitleIndex===undefined
      ? getDb().select({fingerprint:subtitlePreferences.fingerprint}).from(subtitlePreferences).where(and(
        eq(subtitlePreferences.userId,userId),eq(subtitlePreferences.providerItemId,best.row.providerItem.id),eq(subtitlePreferences.sourceId,source.id))).limit(1)
      : [],
  ]);
  const rememberedIndex=remembered?.fingerprint
    ? source.streams.find(stream=>textSubtitle(stream)&&stream.subtitleFingerprint===remembered.fingerprint)?.index
    : undefined;
  const defaultSubtitleIndex=data.subtitleIndex!==undefined
    ? subtitles.some(track=>track.index===data.subtitleIndex)?data.subtitleIndex:null
    : enabled?(rememberedIndex??preferred?.index??(always?subtitles[0]?.index:null)??null):null;
  signal?.throwIfAborted();
  // A user has one prepared/active playback session across audio and video.
  const session=await getDb().transaction(async tx=>{
  await requireFeatureInTransaction(tx,userId,'playback');
  await requireFeatureInTransaction(tx,userId,mediaType==='audio'?'music':'screen');
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId},0))`);
  signal?.throwIfAborted();
  let viewingId = replaced?.viewingId ?? replaced?.id;
  let playedSeconds = fallback?.playedSeconds ?? mixAt?.playedSeconds ?? 0;
  let videoQualified = replaced?.mediaType==='video' && replaced.listenRecorded === true;
  if (fallback || previous) {
    const [active] = await tx.select({id:playbackSessions.id, state:playbackSessions.state, playedSeconds:playbackSessions.playedSeconds,listenRecorded:playbackSessions.listenRecorded}).from(playbackSessions).where(and(
      eq(playbackSessions.userId, userId), isNull(playbackSessions.shareId), ne(playbackSessions.state, 'stopped'),
      gt(playbackSessions.expiresAt, new Date())
    )).limit(1);
    if (previous ? active?.id !== previous.id : !!active) throw new AppError(409, 'The active playback session changed.');
    if (previous && active) {playedSeconds = active.playedSeconds;videoQualified=active.listenRecorded;}
    if (previous && (active?.state === 'active' || active?.state === 'paused')) {
      await enqueuePlaybackActionsInTransaction(tx, userId, {
        sessionId: previous.id, connectionId: previous.connectionId, mediaId: previous.mediaId,
        jellyfinEvent: 'stop', positionSeconds: data.reconfigurePosition ?? previous.positionSeconds,
        durationSeconds: previous.durationSeconds ?? 0,
        paused: true, operationalOnly: true, cleanupOnly: playedSeconds < videoPlaybackMinimum(previous.durationSeconds),
      });
    }
  }
  const [current]=await tx.select({generation:providerConnections.accountGeneration}).from(providerConnections).innerJoin(providerInstances,eq(providerInstances.id,providerConnections.instanceId))
    .where(and(eq(providerConnections.id,best.row.availability.connectionId),eq(providerConnections.userId,userId),eq(providerConnections.status,'connected'),eq(providerInstances.enabled,true))).for('update',{of:providerConnections});
  if(!current||current.generation!==best.accountGeneration)throw new Error('The playback source account changed.');
  if (previous) {
    await tx.update(playbackSessions).set({state:'stopped',updatedAt:new Date()}).where(eq(playbackSessions.id,previous.id));
  } else if (!share) {
    // Reload restores the existing session. A fresh personal Play can instead
    // replace a qualified video whose tab disappeared without sending Stop.
    if (!fallback) {
      const [old] = await tx.select().from(playbackSessions).where(and(
        eq(playbackSessions.userId, userId), isNull(playbackSessions.shareId),
        eq(playbackSessions.mediaType, 'video'), eq(playbackSessions.listenRecorded, true),
        inArray(playbackSessions.state, ['active', 'paused']), gt(playbackSessions.expiresAt, new Date())
      )).limit(1).for('update');
      if (old && old.playedSeconds >= videoPlaybackMinimum(old.durationSeconds)) {
        // A fresh tab can also resume saved progress. Keep its original viewing
        // even across a rewind, but never transfer it to a different entry.
        // What is on in their mix goes on as the same viewing wherever it plays from, as its place is the mix's own.
        const resume = mixed || old.mix ? mixed && old.mix && old.mediaId === item.id : position > 0 && old.mediaId === item.id && old.connectionId === best.row.availability.connectionId &&
          old.accountGeneration === current.generation && old.sequence?.entryId === data.sequence?.entryId &&
          old.sequence?.id === data.sequence?.id && old.sequence?.kind === data.sequence?.kind;
        if (resume) {
          viewingId = old.viewingId ?? old.id;
          playedSeconds = old.playedSeconds;
          videoQualified = true;
          await enqueuePlaybackActionsInTransaction(tx, userId, {
            sessionId:old.id, connectionId:old.connectionId, mediaId:old.mediaId,
            jellyfinEvent:'stop', positionSeconds:old.positionSeconds, durationSeconds:old.durationSeconds ?? 0,
            paused:true, operationalOnly:true,
          });
        } else {
          await applyPlaybackReport(tx, old, 'superseded');
        }
      }
    }
    // It ended somewhere else while this was made ready.
    if (mixAt && !await mixPlace(tx, userId, item.id)) throw new AppError(409, 'Something else is on in your mix now.');
    await tx.execute(sql`update social_checkins set state='cancelled',updated_at=now() where user_id=${userId} and state='active'`);
    await tx.update(playbackSessions).set({state:'stopped',updatedAt:new Date()}).where(and(eq(playbackSessions.userId,userId),sql`${playbackSessions.shareId} is null`,sql`${playbackSessions.state}<>'stopped'`));
  }
  const [prepared] = await tx
    .insert(playbackSessions)
    .values({
      id:sessionId,
      viewingId,
      userId,
      shareId: share?.id,
      shareViewerId: share?.viewerId,
      mediaId: item.id,
      mediaType,
      playedSeconds,
      listenRecorded:mediaType==='video'&&videoQualified,
      listenThreshold:Math.min(100,Math.max(1,Math.trunc(preferences.listenThreshold??50))),
      sequence: data.sequence,
      mix: mixed,
      connectionId: best.row.availability.connectionId,
      accountGeneration: best.accountGeneration,
      providerItemId: best.row.providerItem.id,
      sourceId: source.id,
      edition: best.row.availability.edition,
      providerSessionId: best.playSessionId ?? (share ? new URL(streamPath,'http://resource.invalid').searchParams.get('PlaySessionId') : undefined),
      providerDeviceId,
      maxBitrate:maximum,
      wantedBitrate:music||share||whole?null:Math.trunc(Math.min(source.bitrate||known,ownLimit,2_000_000_000)),
      sharedBitrate:part??null,
      atHome,
      bitrateCeiling:previous ? bitrateLimit : Math.min(household?.profile??Infinity,config.managedBitrate??Infinity,personalBitrate,data.browser.maxBitrate??Infinity,share?.vrchatCodec?vrchatMaximumBitrate:Infinity),
      delivery: best.plan.useHls ? 'hls' : 'direct',
      streamPath,
      positionSeconds: position,
      durationSeconds: duration,
      state: 'prepared',
      correlationId: correlationId(context.getStore()),
      expiresAt,
    })
    .returning();
  signal?.throwIfAborted();
  return prepared;
  });
  if(signal?.aborted){await getDb().update(playbackSessions).set({state:'stopped',cleanupPending:!!share,updatedAt:new Date()}).where(eq(playbackSessions.id,session.id));signal.throwIfAborted();}
  if (session.delivery === 'hls') newStream(session.id);
  void logDiagnostic('info', 'playback.ready', {
    sessionId: session.id, mediaType, delivery: session.delivery, playbackChange,
    durationMs: performance.now() - started, negotiationMs,
  });

  const labels = details.get(item.id);
  return {
    id: session.id,
    initialCrop,
    mediaType,
    sequence: data.sequence,
    mix: mixed || undefined,
    mediaId: item.id,
    detail: labels?.detail ?? '',
    nowPlaying: music ? {
      artist,
      album: typeof best.row.providerItem.snapshot.album === 'string' ? best.row.providerItem.snapshot.album : undefined,
    } : labels?.episode,
    title: item.title,
    artwork: music?(best.row.providerItem.snapshot.primaryImageTag?`/api/v1/providers/${best.row.availability.connectionId}/music/${best.row.providerItem.externalId}/artwork`:undefined):(presentation?playbackArtwork(presentation):undefined),
    backdrop: !music&&presentation?playbackBackground(presentation):undefined,
    url: `/api/v1/playback/${session.id}/stream`,
    kind: best.plan.useHls ? 'hls' : 'direct',
    startSeconds: position,
    durationSeconds: duration,
    playedBeforeRefresh: session.playedSeconds,
    canFallback: !share && !fallback && mediaType === 'video' && !!best.duration && candidates.slice(1).some(candidate =>
      candidate.duration > 0 && Math.abs(candidate.duration - best.duration) <= 2 &&
      namedEdition(candidate.row.availability.edition, item.title).value === namedEdition(best.row.availability.edition, item.title).value &&
      (candidate.row.availability.connectionId !== best.row.availability.connectionId ||
        candidate.row.providerItem.id !== best.row.providerItem.id || candidate.plan.source.id !== source.id)),
    provider: best.instance.name,
    edition: session.edition || undefined,
    subtitles,
    defaultSubtitleIndex,
    subtitlePrompt: !fallback && !previous && preferences.subtitlePrompt === true,
    quality: !share && mediaType === 'video' ? {
      selection: chosen ?? {}, mode: best.plan.mode, bitrate: source.bitrate ?? best.row.availability.bitrate ?? undefined,
      height: source.streams.find(stream => stream.type === 'Video')?.height ?? best.row.availability.height ?? undefined,
      bitrateLimit, allowTranscode: config.allowTranscoding && source.transcoding && (data.browser.nativeHls || data.browser.hlsJs),
      videoCodecs: data.browser.videoCodecs.filter(codec => codec === 'h264' || codec === 'hevc'),
      audioCodecs: data.browser.audioCodecs.filter(codec => codec === 'aac' || codec === 'ac3' || codec === 'eac3'),
      audioIndex: streamQuality?.audioTrack ?? (best.plan.useHls ? source.defaultAudioStreamIndex : undefined) ?? defaultAudioTrack(source.streams)?.index,
      audioTracks: source.streams.filter(stream => stream.type === 'Audio').map(stream => ({ index: stream.index,
        label: stream.title || stream.language || `Audio ${stream.index + 1}`, channels: stream.channels, default: stream.isDefault })),
    } : undefined,
    sources,
  };
}
const playbackReport = v.object({
  positionSeconds: seconds,
  playedSeconds: v.optional(seconds),
  durationSeconds: v.optional(seconds),
  event: v.optional(v.picklist(['start', 'progress', 'pause', 'stop', 'ended']), 'progress'),
  paused: v.optional(v.boolean()),
});
export async function progressPlayback(userId: string, sessionId: string, input: unknown) {
  const data = v.parse(playbackReport, input);
  v.parse(uuid, sessionId);
  // Fetch optional evidence before taking feature/account/report locks. Recheck its identity below.
  const markers=data.event==='start'?undefined:await trustedPlaybackMarkers(userId,sessionId,{finished:true,waitMs:markerReportMs}).catch(()=>undefined);
  let began: string | undefined, playing: typeof playbackSessions.$inferSelect | undefined;
  const result = await getDb().transaction(async (tx) => {
    await lockFeaturePolicyInTransaction(tx,userId);
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId},0))`);
    const [session] = await tx
      .select()
      .from(playbackSessions)
      .where(
        and(
          eq(playbackSessions.id, sessionId),
          eq(playbackSessions.userId, userId),
          gt(playbackSessions.expiresAt, new Date())
        )
      );
    if (!session || session.shareId) throw new Error('This playback session has expired.');
    playing = session;
    return applyPlaybackReport(tx, session, {data, markers, onbegan: () => { began = session.mediaId; }});
  });
  // Friends at the same episode hear of it. Nothing of playing waits for that, or fails with it.
  if (began) void noteNear(userId, began).catch(cause => logDiagnostic('warn', 'job.failed', {stage:'friend-near',failure:classifyFailure(cause),errorCode:diagnosticErrorCode(cause)}));
  if (playing?.endedBy) return {...result, ended: true};
  if (!playing || playing.mediaType === 'audio' || (data.event !== 'progress' && data.event !== 'pause')) return result;
  // Its part of the bandwidth changed since it started. When to follow is for the automation to say, and how is for the player.
  const {wantedBitrate: wants, sharedBitrate: gets, maxBitrate: has, mediaId: title} = playing;
  const change = await (await import('#lib/server/automations/bandwidth.server.js')).changes({wants, gets, has, person: userId, title}).catch(() => undefined);
  return change ? {...result, change} : result;
}

/** Stops what someone watches, as if they had stopped it themselves, and says so to the player when it reports next. Says whether anything played. */
export async function endPlayback(userId: string, {viewing, by}: {viewing?: string; by: string}) {
  return getDb().transaction(async tx => {
    await lockFeaturePolicyInTransaction(tx, userId);
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId},0))`);
    const live = await tx.select().from(playbackSessions).where(and(
      eq(playbackSessions.userId, userId), isNull(playbackSessions.shareId), eq(playbackSessions.mediaType, 'video'),
      ne(playbackSessions.state, 'stopped'), gt(playbackSessions.expiresAt, new Date()),
      viewing ? sql`coalesce(${playbackSessions.viewingId},${playbackSessions.id})=${viewing}::uuid` : undefined,
    ));
    for (const session of live) {
      await applyPlaybackReport(tx, session, 'superseded');
      await tx.update(playbackSessions).set({state: 'stopped', endedBy: by, updatedAt: new Date()}).where(eq(playbackSessions.id, session.id));
    }
    return live.length > 0;
  });
}

// Both callers hold the feature and user locks. Supersession uses only
// previously accepted play time and qualification, never a fresh provider read.
async function applyPlaybackReport(
  tx: Parameters<Parameters<Database['transaction']>[0]>[0],
  session: typeof playbackSessions.$inferSelect,
  report: 'superseded' | {data: v.InferOutput<typeof playbackReport>; markers?: Awaited<ReturnType<typeof trustedPlaybackMarkers>>; /** They watched long enough to count as having begun. */ onbegan?: () => void}
) {
    const {id: sessionId, userId} = session;
    const data: v.InferOutput<typeof playbackReport> = report === 'superseded'
      ? {event:'stop', positionSeconds:session.positionSeconds}
      : report.data;
    const markers = report === 'superseded' ? undefined : report.markers;
    const [admission]=await tx.execute<{allowed:boolean}>(sql`select coast_feature_enabled(${userId}::uuid,'playback') and coast_feature_enabled(${userId}::uuid,${session.mediaType==='audio'?'music':'screen'})
      and (not coalesce((select access_defaults->>'libraryOnly'='true' from users where id=${userId}),false)
        or ${managedPlaybackFence(userId,session.mediaId,session.connectionId,session.providerItemId)}) as allowed`);
    if(!admission.allowed){
      if (report === 'superseded') return {complete:false,state:null,disabled:true};
      if(session.state!=='stopped'){
        await enqueuePlaybackActionsInTransaction(tx,userId,{sessionId,connectionId:session.connectionId,mediaId:session.mediaId,jellyfinEvent:'stop',positionSeconds:session.positionSeconds,durationSeconds:session.durationSeconds??0,paused:true,operationalOnly:true,cleanupOnly:session.mediaType==='video'&&session.playedSeconds<videoPlaybackMinimum(session.durationSeconds)});
        await tx.update(playbackSessions).set({state:'stopped',updatedAt:new Date()}).where(eq(playbackSessions.id,sessionId));
      }
      return {complete:false,state:null,disabled:true};
    }
    const [account]=await tx.select({generation:providerConnections.accountGeneration}).from(providerConnections)
      .innerJoin(providerInstances,eq(providerInstances.id,providerConnections.instanceId))
      .where(and(eq(providerConnections.id,session.connectionId),eq(providerConnections.userId,userId),eq(providerConnections.status,'connected'),eq(providerInstances.enabled,true))).for('update',{of:providerConnections});
    if(!account||account.generation!==session.accountGeneration){
      if (report === 'superseded') return {complete:false,state:null,disabled:true};
      throw new Error('The playback source account changed.');
    }
    const stop = data.event === 'stop' || data.event === 'ended';
    if(data.event==='start')await tx.execute(sql`update social_checkins set state='cancelled',updated_at=now() where user_id=${userId} and state='active'`);
    const firstStart = session.state === 'prepared' && data.event === 'start';
    const resumed = session.state === 'paused' && data.event === 'start';
    if (
      session.state === 'stopped' ||
      (session.state === 'prepared' && !firstStart) ||
      (data.event === 'start' && !firstStart && !resumed)
    ) {
      if (session.state === 'prepared' && stop)
        await tx
          .update(playbackSessions)
          .set({ state: 'stopped', updatedAt: new Date() })
          .where(eq(playbackSessions.id, sessionId));
      const [state] = await tx
        .select()
        .from(trackingState)
        .where(and(eq(trackingState.userId, userId), eq(trackingState.mediaId, session.mediaId)));
      return { complete: session.mediaType==='audio'?session.listenRecorded:session.state === 'prepared' ? false : (state?.watched ?? false), state };
    }
    const duration = session.durationSeconds || data.durationSeconds || 0;
    const position = duration ? Math.min(data.positionSeconds, duration) : data.positionSeconds;
    const playedSeconds = acceptedPlayedTime(session.playedSeconds, data.playedSeconds ?? session.playedSeconds,
      (Date.now() - session.updatedAt.getTime()) / 1000, session.state === 'active');
    const nextState = stop
      ? 'stopped'
      : data.event === 'start'
        ? 'active'
        : data.event === 'pause' || data.paused || session.state === 'paused'
          ? 'paused'
          : 'active';
    if(session.mediaType==='audio'){
      const listened=session.listenRecorded||listenReached(playedSeconds,duration,session.listenThreshold);
      if(listened&&!session.listenRecorded)await recordMusicListen(tx,userId,session.mediaId,session.id,'playback');
      const savedPosition=data.event==='ended'?0:position;
      await tx.insert(musicProgress).values({userId,trackId:session.mediaId,positionSeconds:savedPosition,durationSeconds:duration||null})
        .onConflictDoUpdate({target:[musicProgress.userId,musicProgress.trackId],set:{positionSeconds:savedPosition,durationSeconds:duration||null,updatedAt:new Date()}});
      await enqueuePlaybackActionsInTransaction(tx,userId,{sessionId,connectionId:session.connectionId,mediaId:session.mediaId,jellyfinEvent:firstStart?'start':stop?'stop':'progress',positionSeconds:position,durationSeconds:duration,paused:nextState==='paused'});
      await tx.update(playbackSessions).set({playedSeconds,listenRecorded:listened,positionSeconds:position,state:nextState,updatedAt:new Date()}).where(eq(playbackSessions.id,sessionId));
      return {complete:listened,state:{positionSeconds:position}};
    }
    const minimumPlayedSeconds=videoPlaybackMinimum(duration);
    const qualified = playedSeconds >= minimumPlayedSeconds;
    const firstQualifiedReport = qualified && session.playedSeconds < minimumPlayedSeconds;
    if (firstQualifiedReport && !stop && !session.mix && report !== 'superseded') report.onbegan?.();
    const sourceEventId = `playback:${session.viewingId ?? session.id}`;
    const [completed] = qualified ? await tx.select({ id: trackingEvents.id }).from(trackingEvents).where(and(
      eq(trackingEvents.userId, userId), eq(trackingEvents.source, 'playback'), eq(trackingEvents.sourceEventId, sourceEventId)
    )).limit(1) : [];
    const credits=markers&&session.durationSeconds&&markers.durationSeconds===session.durationSeconds&&markers.connectionId===session.connectionId&&
      markers.itemId===session.providerItemId&&markers.accountGeneration===session.accountGeneration?classifyCredits(session.durationSeconds,markers.segments,markers.chapters):undefined;
    if (session.mix) {
      const reached = session.listenRecorded || (data.event !== 'start' && videoCompletionReached(position, duration, playedSeconds, credits));
      const complete = stop && qualified && reached;
      const tells = await mixHeard(tx, userId, {mediaId: session.mediaId, over: complete || data.event === 'ended', positionSeconds: position, playedSeconds});
      const eventId = complete ? await watchedApart(tx, userId, {mediaId: session.mediaId, sourceEventId: `playback:${session.viewingId ?? session.id}`,
        durationSeconds: duration || undefined, editionId: `${session.connectionId}:${session.sourceId}`, tells}) : undefined;
      const jellyfin = {sessionId, connectionId: session.connectionId, mediaId: session.mediaId, durationSeconds: duration, paused: false, operationalOnly: true};
      if (eventId && tells) {
        // Only the whole of it is told, so that nobody elsewhere hears of a place halfway through an old episode.
        await enqueueTraktChangeInTransaction(tx, userId, {mediaId: session.mediaId, category: 'history', eventId});
        await enqueuePlaybackActionsInTransaction(tx, userId, {...jellyfin, jellyfinEvent: 'start', positionSeconds: 0});
        await enqueuePlaybackActionsInTransaction(tx, userId, {...jellyfin, jellyfinEvent: 'stop', positionSeconds: duration});
      }
      if (stop && session.delivery === 'hls') await enqueuePlaybackActionsInTransaction(tx, userId, {...jellyfin, jellyfinEvent: 'stop', positionSeconds: position, paused: true, cleanupOnly: true});
      await tx.update(playbackSessions).set({positionSeconds: position, playedSeconds, listenRecorded: reached, durationSeconds: duration || null, state: nextState, updatedAt: new Date()}).where(eq(playbackSessions.id, sessionId));
      return {complete, qualified: reached, state: null};
    }
    // The legacy audio flag is unused by video; persist qualification here without a new schema.
    // A handoff copies it. Only a terminal report or actual replacement finalizes this viewing.
    const completionQualified=session.listenRecorded||(data.event!=='start'&&videoCompletionReached(position,duration,playedSeconds,credits));
    const complete = stop && qualified && completionQualified;
    let state = null;
    if (qualified && !completed && data.event !== 'start') {
      const updated = await trackInTransaction(tx, userId, {
        mediaId: session.mediaId,
        action: complete ? 'watch' : 'progress',
        positionSeconds: complete ? 0 : position,
        durationSeconds: duration || undefined,
        editionId: `${session.connectionId}:${session.sourceId}`,
        source: 'playback',
        sequence: session.sequence ?? undefined,
        ...(complete ? { sourceEventId, rewatch: true } : {}),
        acknowledged: true,
      });
      state = updated.state;
      if (complete && updated.changed && updated.eventId && !updated.duplicate)
        await enqueueTraktChangeInTransaction(tx, userId, {
          mediaId: session.mediaId,
          category: 'history',
          eventId: updated.eventId,
          fromPlayback: true,
        });
    }
    if ((qualified && (!completed || stop || firstStart)) || (!qualified && stop && session.delivery === 'hls')) {
      await enqueuePlaybackActionsInTransaction(tx, userId, {
        sessionId,
        connectionId: session.connectionId,
        mediaId: session.mediaId,
        jellyfinEvent: stop ? 'stop' : firstStart || firstQualifiedReport ? 'start' : 'progress',
        viewingId: session.viewingId ?? undefined,
        traktEvent:
          stop || complete
            ? 'stop'
            : firstStart || resumed || firstQualifiedReport
              ? 'start'
              : data.event === 'pause' || (nextState === 'paused' && session.state !== 'paused')
                ? 'pause'
                : undefined,
        positionSeconds: completed || complete ? duration : position,
        durationSeconds: duration,
        paused: nextState === 'paused',
        operationalOnly: !qualified || !!completed,
        cleanupOnly: !qualified,
      });
    }
    await tx
      .update(playbackSessions)
      .set({
        positionSeconds: position,
        playedSeconds,
        listenRecorded:completionQualified,
        durationSeconds: duration || null,
        state: nextState,
        updatedAt: new Date(),
      })
      .where(eq(playbackSessions.id, sessionId));
    return { complete: !!completed || complete, qualified:completionQualified, state };
}
// Jellyfin lists every three seconds in about 750 bytes, so a five-hour film takes over 4 MB.
const maxPlaylistBytes = 16 * 1024 * 1024;
/** Rewrite every HLS URI into an encrypted capability scoped to this authorised session. */
export async function rewriteHlsManifest(
  text: string,
  resolve: (reference: string) => Promise<string>,
  start?: number
) {
  if (!text.startsWith('#EXTM3U')) throw new Error('Jellyfin returned an invalid HLS playlist.');
  const lines = [];
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith('#')) {
      let transformed = line;
      const references = [...line.matchAll(/URI="([^"]+)"/g)];
      for (const match of references)
        transformed = transformed.replace(match[0], `URI="${await resolve(match[1])}"`);
      lines.push(transformed);
    } else lines.push(line.trim() ? await resolve(line.trim()) : line);
  }
  // Where to begin, so that a player doesn't load the start first.
  if (start) lines.splice(1, 0, `#EXT-X-START:TIME-OFFSET=${start},PRECISE=YES`);
  return lines.join('\n');
}
export async function streamPlayback(
  userId: string,
  sessionId: string,
  request: Request,
  shareId?: string,
  resources?: {url:(path:string,url:string)=>Promise<string>;headersReceived?:()=>Promise<void>;vrchatCodec?:VrchatVideoCodec;estimatedDelivery?:()=>void;segmentDelivered?:(start:number,length:number)=>Promise<void>}
): Promise<Response> {
  const [session] = await getDb()
    .select()
    .from(playbackSessions)
    .where(
      and(
        eq(playbackSessions.id, v.parse(uuid, sessionId)),
        eq(playbackSessions.userId, userId),
        gt(playbackSessions.expiresAt, new Date())
      )
    );
  if (!session || (session.shareId ?? undefined) !== shareId || session.state === 'stopped')
    return new Response('Playback session expired.', { status: 410 });
  const policy=await requireFeature(userId,'playback');
  if(policy.libraryOnly && !await managedPlaybackAccess(userId,session.mediaId,session.connectionId,session.providerItemId))
    return new Response('This title is unavailable in your library.',{status:404});
  requireEnabledCategory(policy,session.mediaType==='audio'?'music':'screen');
  context.enterWith(session.correlationId);
  void logDiagnostic('trace', 'playback.timing', { sessionId: session.id });
  const { adapter, connection, instance } = await getJellyfin(userId, session.connectionId);
  if(connection.accountGeneration!==session.accountGeneration)return new Response('Playback source account changed.',{status:410});
  const [item] = await getDb()
    .select({externalId:providerItems.externalId})
    .from(providerItems)
    .where(eq(providerItems.id, session.providerItemId));
  if (!item) return new Response('Playback source unavailable.', { status: 404 });
  const { searchParams } = new URL(request.url), resource = searchParams.get('resource'), start = Number(searchParams.get('start'));
  let path = session.streamPath;
  if (resource) {
    let payload;
    try {
      payload = v.parse(
        v.object({ sessionId: uuid, path: v.string(), expiresAt: v.number() }),
        JSON.parse(await decryptCredential(resource))
      );
    } catch {
      return new Response('Invalid playback resource.', { status: 403 });
    }
    if (payload.sessionId !== session.id || payload.expiresAt < Date.now())
      return new Response('Invalid playback resource.', { status: 403 });
    path = payload.path;
  }
  const serverUrl = instanceServerUrl(instance);
  const prefix = new URL(serverUrl).pathname.replace(/\/$/, '');
  path = playbackResourcePath(serverUrl, item.externalId, `${prefix}${path}`,undefined,session.mediaType,instance.baseUrl);
  if(shareId && session.providerDeviceId && session.providerSessionId && session.maxBitrate){
    path=sharedResourcePath(path,{...session,providerDeviceId:session.providerDeviceId,providerSessionId:session.providerSessionId,maxBitrate:session.maxBitrate,vrchatCodec:resources?.vrchatCodec});
  }
  const credentials = v.parse(
    v.object({ accessToken: v.string() }),
    JSON.parse(await decryptCredential(connection.credentials!))
  );
  const headers = new Headers({
    Authorization: jellyfinAuthorization(session.providerDeviceId??userId, credentials.accessToken),
  });
  const range = request.headers.get('range');
  if (range && /^bytes=\d*-\d*$/.test(range)) headers.set('Range', range);
  const requestedPlaylist = /\.m3u8(?:\?|$)/i.test(path);
  request.signal.throwIfAborted();
  const fetchConfig = { ...(await instanceFetchConfig(instance)), timeoutMs: 20000 };
  const piecesOf = (range?: string | null) => { const own = new Headers(headers); own.delete('Range'); if (range) own.set('Range', range); return own; };
  const piece = !shareId && session.mediaType === 'video' && session.delivery === 'hls' && session.providerSessionId && request.method === 'GET' && !requestedPlaylist
    ? await streamPiece({
        userId, mediaId: session.mediaId, sessionId: session.id, instanceId: instance.id, path, range: headers.get('Range'), signal: request.signal,
        // Without the part the player asked for: Coast cuts that from the whole piece itself.
        read: (path, signal, range) => secureProviderFetch(fetchConfig, path, { headers: piecesOf(range), signal }, { stream: true, maxBytes: 128 * 1024 ** 3 }),
        stop: (deviceId, playSessionId) => adapter.stopEncoding(deviceId, playSessionId),
        stopOwn: () => adapter.stopEncoding(session.providerDeviceId ?? userId, session.providerSessionId!),
        ping: playSessionId => adapter.keepEncoding(playSessionId),
      })
    : null;
  request.signal.throwIfAborted();
  const response = piece ?? await secureProviderFetch(
    fetchConfig,
    path,
    { method: request.method === 'HEAD' ? 'HEAD' : 'GET', headers, signal: request.signal },
    { stream: true, maxBytes: requestedPlaylist ? maxPlaylistBytes : 128 * 1024 ** 3 }
  );
  try { await resources?.headersReceived?.(); }
  catch (cause) { await response.body?.cancel(); throw cause; }
  if (!response.ok && response.status !== 206) {
    await response.body?.cancel();
    return new Response('The media source could not deliver playback.', { status: 502 });
  }
  const outgoing = new Headers({
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  for (const name of [
    'Content-Type',
    'Content-Length',
    'Content-Range',
    'Accept-Ranges',
    'Last-Modified',
  ]) {
    const value = response.headers.get(name);
    if (value) outgoing.set(name, value);
  }
  const contentType = (response.headers.get('content-type') || 'application/octet-stream')
    .split(';')[0]
    .toLowerCase();
  const playlist = requestedPlaylist || /mpegurl/i.test(contentType);
  if (
    !playlist &&
    !/^(video\/|audio\/|text\/vtt$|application\/(octet-stream|mp4)$)/.test(contentType)
  ) {
    await response.body?.cancel();
    return new Response('Invalid playback response.', { status: 502 });
  }
  outgoing.set('Content-Security-Policy', "default-src 'none'; sandbox");
  if (playlist && request.method !== 'HEAD') {
    const body = await response.text();
    if (body.length > maxPlaylistBytes) throw new Error('The HLS manifest is too large.');
    const rewritten = await rewriteHlsManifest(body, async (reference) => {
      const child = playbackResourcePath(serverUrl, item.externalId, reference, path,session.mediaType,instance.baseUrl);
      const url=await playbackResourceUrl(session.id, child, session.expiresAt) + (start > 0 && /\.m3u8(?:\?|$)/i.test(child) ? `&start=${start}` : '');
      return resources ? resources.url(child,url) : url;
    }, start > 0 ? start : undefined);
    outgoing.delete('Content-Length');
    outgoing.set('Content-Type', 'application/vnd.apple.mpegurl');
    return new Response(rewritten, { headers: outgoing });
  }
  let body = response.body;
  if (resources?.vrchatCodec && request.method === 'GET' && body && /\.(?:ts|m4s|mp4)(?:\?|$)/i.test(path)) {
    const params = new URL(path, 'http://resource.invalid').searchParams;
    const start = Number(params.get('runtimeTicks') ?? NaN);
    const length = Number(params.get('actualSegmentLengthTicks') ?? NaN);
    const contentRange = /^bytes 0-(\d+)\/(\d+)$/.exec(outgoing.get('content-range') ?? '');
    const fullSegment = response.status === 200 || (contentRange && Number(contentRange[1])+1 === Number(contentRange[2]));
    if (Number.isSafeInteger(start) && start >= 0 && fullSegment) {
      const delivered = resources.segmentDelivered;
      const completeSegment = session.durationSeconds && Number.isSafeInteger(start+length) && length >= 10_000;
      if ((delivered || resources.estimatedDelivery) && completeSegment) {
        body = body.pipeThrough(new TransformStream({
          async flush() {
            resources.estimatedDelivery?.();
            if (delivered) try { await delivered(start, length); }
            catch (error) { void logDiagnostic('warn','playback.failed',{sessionId,stage:'share-progress',failure:classifyFailure(error)}); }
          },
        }));
      }
      if (!delivered || !completeSegment) {
        await getDb().update(playbackSessions).set({state:'active',positionSeconds:Math.min(start/10_000_000,session.durationSeconds??2592000),updatedAt:new Date()}).where(and(eq(playbackSessions.id,session.id),sql`${playbackSessions.state}<>'stopped'`,sql`${playbackSessions.updatedAt}<now()-interval '5 seconds'`));
      }
    }
  }
  return new Response(body, { status: response.status, headers: outgoing });
}

type TrailerViewer = { connectionId:string; viewerId:string; shareId:string; expiresAt:number };
/** Local trailers use the persistent native video element without creating tracking events. */
export async function getTrailer(userId: string, mediaId: string,signal?:AbortSignal, viewer?:TrailerViewer): Promise<{url:string|null;crop:import('./crop').VideoCrop|null}> {
  signal?.throwIfAborted();
  await requireFeature(userId,'playback');
  await requireFeature(userId,'screen');
  const rows = await getDb()
    .select({ availability, providerItem: providerItems })
    .from(availability)
    .innerJoin(providerItems, eq(providerItems.id, availability.providerItemId))
    .where(
      and(
        eq(availability.userId, userId),
        viewer ? eq(availability.connectionId, viewer.connectionId) : undefined,
        eq(availability.mediaId, mediaId),
        eq(availability.state, 'available')
      )
    );
  for (const row of rows)
    try {
      const { adapter, connection } = await getJellyfin(userId, row.availability.connectionId);
      signal?.throwIfAborted();
      const trailers = await adapter.localTrailers(
        connection.externalUserId!,
        row.providerItem.externalId,signal
      );
      for (const trailer of trailers) {
        const info = await adapter.playbackInfo(
          trailer.id,
          connection.externalUserId!,
          {
            containers: ['mp4', 'm4v'],
            videoCodecs: ['h264'],
            audioCodecs: ['aac', 'mp3'],
            nativeHls: false,
            hlsJs: false,
          },
          20000000,{signal}
        );
        const source = info.sources.find(
          (s) =>
            s.directPlay &&
            ['mp4', 'm4v'].includes(s.container || '') &&
            s.streams.some((x) => x.type === 'Video' && x.codec === 'h264')
        );
        if (source) {
          const token = await encryptCredential(
            JSON.stringify({
              userId,
              mediaId,
              connectionId: connection.id,
              trailerId: trailer.id,
              sourceId: source.id,
              viewerId: viewer?.viewerId,
              shareId: viewer?.shareId,
              expiresAt: Math.min(viewer?.expiresAt ?? Infinity, Date.now() + 24 * 3600000),
            })
          );
          const crop=await providerVideoCrop(adapter,trailer.id,source,signal);
          signal?.throwIfAborted();
          const route=viewer ? `/api/share/hero-stream/${viewer.shareId}` : `/api/v1/trailer/${mediaId}`;
          return {url:`${route}?resource=${encodeURIComponent(token)}`,crop};
        }
      }
    } catch {
      signal?.throwIfAborted();
      /* Trailer failure leaves the artwork in place. */
    }
  return {url:null,crop:null};
}
/** Which trailer an address is about, once this account may still see what it belongs to. Otherwise the answer to give. */
export async function openTrailer(
  userId: string,
  mediaId: string,
  request: Request,
  viewer?: TrailerViewer
) {
  await requireFeature(userId,'playback');
  await requireFeature(userId,'screen');
  const resource = new URL(request.url).searchParams.get('resource');
  if (!resource) return new Response('Trailer unavailable.', { status: 404 });
  let payload;
  try {
    payload = v.parse(
      v.object({
        userId: uuid,
        mediaId: uuid,
        connectionId: uuid,
        viewerId: v.optional(uuid),
        shareId: v.optional(uuid),
        trailerId: v.pipe(v.string(), v.regex(/^[\w-]+$/)),
        sourceId: v.string(),
        frame: v.optional(v.object({ width: v.number(), height: v.number() })),
        expiresAt: v.number(),
      }),
      JSON.parse(await decryptCredential(resource))
    );
  } catch {
    return new Response('Trailer unavailable.', { status: 403 });
  }
  if (payload.userId !== userId || payload.mediaId !== mediaId || payload.expiresAt <= Date.now() ||
      payload.viewerId !== viewer?.viewerId || payload.shareId !== viewer?.shareId ||
      (viewer && payload.connectionId !== viewer.connectionId))
    return new Response('Trailer unavailable.', { status: 403 });
  const [access] = await getDb()
    .select({ id: availability.id })
    .from(availability)
    .where(
      and(
        eq(availability.userId, userId),
        eq(availability.mediaId, mediaId),
        eq(availability.connectionId, payload.connectionId),
        eq(availability.state, 'available')
      )
    )
    .limit(1);
  if (!access) return new Response('Trailer unavailable.', { status: 403 });
  return payload;
}
export async function streamTrailer(
  userId: string,
  mediaId: string,
  request: Request,
  viewer?: TrailerViewer
): Promise<Response> {
  const payload = await openTrailer(userId, mediaId, request, viewer);
  if (payload instanceof Response) return payload;
  const { connection, instance } = await getJellyfin(userId, payload.connectionId),
    credentials = JSON.parse(await decryptCredential(connection.credentials!)) as {
      accessToken: string;
    };
  const headers = new Headers({
    Authorization: jellyfinAuthorization(userId, credentials.accessToken),
  });
  const range = request.headers.get('range');
  if (range && /^bytes=\d*-\d*$/.test(range)) headers.set('Range', range);
  const query = new URLSearchParams({ static: 'true', mediaSourceId: payload.sourceId });
  const response = await secureProviderFetch(
    await instanceFetchConfig(instance),
    `/Videos/${payload.trailerId}/stream?${query}`,
    { headers, signal: request.signal },
    { stream: true, maxBytes: 2 * 1024 ** 3 }
  );
  if (!response.ok && response.status !== 206) {
    await response.body?.cancel();
    return new Response('Trailer unavailable.', { status: 502 });
  }
  const mime = (response.headers.get('content-type') || '').split(';')[0].toLowerCase();
  if (!mime.startsWith('video/') && mime !== 'application/octet-stream') {
    await response.body?.cancel();
    return new Response('Invalid trailer response.', { status: 502 });
  }
  const outgoing = new Headers({
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
  });
  for (const key of ['Content-Type', 'Content-Length', 'Content-Range', 'Accept-Ranges']) {
    const value = response.headers.get(key);
    if (value) outgoing.set(key, value);
  }
  return new Response(response.body, { status: response.status, headers: outgoing });
}

export async function recordPlaybackError(userId: string, sessionId: string, code: unknown) {
  const [session] = await getDb()
    .select({ id: playbackSessions.id, mediaType: playbackSessions.mediaType, delivery: playbackSessions.delivery })
    .from(playbackSessions)
    .where(
      and(eq(playbackSessions.id, v.parse(uuid, sessionId)), eq(playbackSessions.userId, userId))
    );
  if (!session) throw new Error('Playback session not found.');
  void logDiagnostic('error', 'playback.failed', {
    sessionId: session.id,
    stage: 'player',
    mediaType: session.mediaType,
    delivery: session.delivery,
    failure: 'media',
    code: typeof code === 'number' && Number.isInteger(code) && code >= 0 && code <= 4 ? code : 0,
  });
}

/** Shared playback labels for the controller, system controls and party cards. */
export async function playbackDetails(items:{id:string;kind:string;year?:number|null;captionSubtitle?:string}[]) {
  const episodeIds = items.filter(item => item.kind === 'episode').map(item => item.id);
  const episodeRows = episodeIds.length ? await getDb().select({
    id: episodes.mediaId, show: media.title, season: episodes.seasonNumber, number: episodes.episodeNumber,
  }).from(episodes).innerJoin(media, eq(media.id, episodes.showId)).where(inArray(episodes.mediaId, episodeIds)) : [];
  const episodesById = new Map(episodeRows.map(episode => [episode.id, episode]));
  return new Map<string, { detail: string; episode?: { seriesTitle: string; episodeCode: string } }>(items.map(item => {
    const episode = episodesById.get(item.id);
    if (episode) {
      const season = `S${String(episode.season).padStart(2, '0')}`;
      const number = `E${String(episode.number).padStart(2, '0')}`;
      return [item.id, {
        detail: `${episode.show} · ${season} ${number}`,
        episode: { seriesTitle: episode.show, episodeCode: `${season}${number}` },
      }];
    }
    const kind = item.kind === 'movie' ? 'Movie' : item.kind === 'track' ? 'Track' : item.kind === 'album' ? 'Album' : 'Episode';
    return [item.id, { detail: item.captionSubtitle ?? [item.year, kind].filter(Boolean).join(' · ') }];
  }));
}
