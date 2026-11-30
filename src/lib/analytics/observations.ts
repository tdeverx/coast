import * as v from 'valibot';
import { mediaDetailTarget } from '#lib/media/detail-target.js';

export const observationTypes = ['impression', 'detail_open', 'select', 'save', 'request_submit', 'search', 'search_result', 'read_activity', 'music_skip', 'play_attempt', 'play_first_frame', 'play_failure', 'play_exit', 'play_coverage'] as const;
export const observationSurfaces = ['for-you', 'discover', 'library', 'search', 'progress', 'lists', 'profile', 'details', 'music', 'games', 'people', 'synced', 'share', 'direct'] as const;
const id = v.pipe(v.string(), v.uuid());
const key = v.pipe(v.string(), v.maxLength(120), v.regex(/^(?:openlibrary:OL\d+W|comic-vine:4000-\d+|igdb:[\da-f-]{36}:\d+|music:[\da-f-]{36}:[\da-f-]{32,36}|reading-group:[\da-f-]{36})$/i));
const bounded = (max: number) => v.pipe(v.number(), v.finite(), v.minValue(0), v.maxValue(max));
const integer = (max: number) => v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(max));
const observation = v.pipe(v.strictObject({
  id, type: v.picklist(observationTypes), occurredAt: v.pipe(v.string(), v.isoTimestamp()), sessionId: id,
  workId: v.optional(id), mediaKey: v.optional(key), viewingId: v.optional(id), journeyId: v.optional(id), parentId: v.optional(id),
  surface: v.optional(v.picklist(observationSurfaces)), shelf: v.optional(v.pipe(v.string(), v.regex(/^[a-z0-9][a-z0-9_-]{0,79}$/))),
  position: v.optional(integer(100_000)), query: v.optional(v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(200))),
  resultCount: v.optional(integer(1_000_000)), resultState: v.optional(v.picklist(['complete','partial','pending'])),
  intervals: v.optional(v.pipe(v.array(v.tuple([bounded(2_592_000), bounded(2_592_000)])), v.minLength(1), v.maxLength(32))),
  durationSeconds: v.optional(bounded(2_592_000)),
  activeSeconds: v.optional(bounded(120)), readingPage: v.optional(integer(1_000_000)), readingFraction: v.optional(bounded(1)),
  reason: v.optional(v.picklist(['detail', 'play', 'read', 'request', 'watchlist', 'favourite', 'collection', 'queue', 'list', 'progress', 'decode', 'network', 'prepare', 'cancelled', 'ended', 'stopped', 'before_frame', 'under_minimum'])),
}), v.check(e => e.type === 'search_result' ? !!e.parentId && !!e.resultState && !e.query && !e.workId && !e.mediaKey : e.type === 'search' ? !!e.query && !!e.resultState && !e.workId && !e.mediaKey : !!(e.workId || e.mediaKey) && e.query === undefined),
v.check(e => {
  if (e.workId && e.mediaKey) return false;
  if (e.type==='play_first_frame' || e.type==='music_skip') return !!e.workId && !!e.viewingId;
  if (e.type==='play_exit') return !!e.workId && (!!e.viewingId || e.reason==='cancelled' && !!e.parentId);
  if (e.type==='play_failure') return !!e.workId && (!!e.viewingId || e.reason==='prepare' && !!e.parentId);
  return true;
}),
v.check(e => e.type === 'read_activity' ? !!e.viewingId && !!e.activeSeconds : e.activeSeconds === undefined && e.readingPage === undefined && e.readingFraction === undefined),
v.check(e => e.type === 'play_coverage' ? !!e.viewingId && !!e.durationSeconds && !!e.intervals?.every(([a,b]) => b > a && b <= e.durationSeconds!) : e.intervals === undefined));
export type AnalyticsObservation = v.InferOutput<typeof observation>;
export type ObservationInput = Omit<AnalyticsObservation, 'id' | 'occurredAt' | 'sessionId'>;
export type MediaIdentity = Pick<AnalyticsObservation, 'workId' | 'mediaKey'>;
const batch = v.strictObject({version:v.literal(1), actorId:v.nullable(id), events:v.pipe(v.array(observation),v.minLength(1),v.maxLength(50))});
export function parseAnalyticsBatch(raw: unknown): AnalyticsObservation[] { return v.parse(batch, raw).events; }

export function mediaIdentity(href: string | undefined | null, base: Pick<URL,'href'|'origin'>): MediaIdentity | undefined {
  if (!href) return;
  const target = mediaDetailTarget(href, base);
  if (!target) return;
  if (target.kind === 'work') return {workId:target.id};
  if (target.kind === 'reading-provider') return {mediaKey:target.provider+':'+target.id};
  if (target.kind === 'game-provider') return {mediaKey:'igdb:'+target.instanceId+':'+target.id};
  if (target.kind === 'music-source') return {mediaKey:'music:'+target.connectionId+':'+target.id};
  if (target.kind === 'reading-group') return {mediaKey:'reading-group:'+target.id};
}
