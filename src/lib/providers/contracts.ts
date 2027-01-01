import type { ScreenKind } from '#lib/media/model.js';
import type { ArtworkImages, ArtworkType } from '#lib/artwork.js';
/** Provider transports are injected server-side and must enforce Coast network policy. */
export type ProviderTransport = (path: string, init?: RequestInit) => Promise<unknown>;
export type MediaKind = ScreenKind;
export type DiscoverKind = 'movie' | 'show';
export interface CastMember {
  id: number;
  name: string;
  character: string;
  portrait?: string;
}
export interface CatalogueFacts {
  status?: string;
  tagline?: string;
  originalLanguage?: string;
  languages?: string[];
  countries?: string[];
  networks?: { id?: string; name: string }[];
  studios?: { id?: string; name: string }[];
  credits?: { id: string; name: string; role: string }[];
  audience?: { score: number; votes?: number; scale: 10 | 100 };
  lastAiredOn?: string;
  seasonCount?: number;
  episodeCount?: number;
  nextEpisode?: { title?: string; date?: string; season?: number; episode?: number } | null;
  budgetUsd?: number;
  revenueUsd?: number;
  sortTitle?: string;
  episodeType?: string;
}

export interface Metadata {
  provider: string;
  externalId: string;
  kind: MediaKind;
  title: string;
  originalTitle?: string;
  overview?: string;
  posterPath?: string;
  backdropPath?: string;
  artwork?: ArtworkImages;
  artworkUpdatedAt?: string;
  releaseDate?: string;
  facts?: CatalogueFacts;
  airSchedule?: { time: string; timeZone?: string; weekday?: number };
  runtimeMinutes?: number;
  genres?: string[];
  tasteFeatures?: import('#lib/social/taste-profile.js').TasteFeatures;
  language?: string;
  region?: string;
  certificate?: string;
  externalIds?: Record<string, string>;
  seasonNumber?: number;
  episodeNumber?: number;
  children?: Metadata[];
  /** Null when the source says it is in none, left out when the source did not say. */
  collection?: { id: string; name: string } | null;
  trailerKey?: string;
  cast?: CastMember[];
  recommendations?: Metadata[];
}
export interface MetadataProvider {
  search(query: string, page?: number): Promise<Metadata[]>;
  trending(page?: number): Promise<Metadata[]>;
  details(kind: DiscoverKind, id: string): Promise<Metadata>;
}
export interface MediaStream {
  index: number;
  type: 'Video' | 'Audio' | 'Subtitle';
  codec?: string;
  channels?: number;
  language?: string;
  title?: string;
  isDefault?: boolean;
  isOriginal?: boolean;
  isForced?: boolean;
  isExternal?: boolean;
  subtitleFingerprint?: string;
  deliveryUrl?: string;
  deliveryMethod?: string;
  width?: number;
  height?: number;
  frameRate?: number;
}
export interface PlaybackSource {
  id: string;
  name: string;
  container?: string;
  bitrate?: number;
  durationSeconds?: number;
  directPlay: boolean;
  directStream: boolean;
  transcoding: boolean;
  transcodingUrl?: string;
  transcodingContainer?: string;
  defaultAudioStreamIndex?: number;
  streams: MediaStream[];
  raw: Record<string, unknown>;
}
export interface AvailableItem {
  /** Distinguishes an explicit empty library source list from an omitted field. */
  emptyPlaybackSources?: boolean;
  id: string;
  /** The service's own mark for this state of the item. The same mark means nothing about it was saved since. */
  version?: string;
  /** Coast already has all there is to this version. Only what changes without a new one was read again. */
  known?: boolean;
  kind: 'movie' | 'show' | 'season' | 'episode';
  metadata: Metadata;
  addedAt?: string;
  /** Account-scoped expected leaf count; never grants access or proves server inventory. */
  expectedMembers?: number;
  /** Raw library visibility evidence; never personal state or an access grant by itself. */
  access?: { sourceType?: string | null; tags?: string[]; officialRating?: string | null; customRating?: string | null; locationType?: string | null };
  parentId?: string;
  showId?: string;
  showTitle?: string;
  seasonNumber?: number;
  episodeNumber?: number;
  userData?: {
    favourite?: boolean;
    played: boolean;
    positionSeconds: number;
    playCount: number;
    lastPlayedAt?: string;
  };
  sources: PlaybackSource[];
  artwork?: Partial<Record<ArtworkType, { tag: string; index: number }>>;
}
export interface LibraryPage {
  items: AvailableItem[];
  total: number;
  nextOffset: number | null;
}
export interface BrowserCapabilities {
  containers: string[];
  videoCodecs: string[];
  audioCodecs: string[];
  nativeHls: boolean;
  hlsJs: boolean;
  maxBitrate?: number;
  maxWidth?: number;
}
export interface PlaybackPolicy {
  delivery: 'allow-direct' | 'relay-only';
  maxBitrate: number;
  allowTranscoding: boolean;
}
export interface RequestScope {
  kind: DiscoverKind;
  tmdbId: number;
  seasons?: number[];
  is4k: boolean;
  serverId?: number;
}
export interface RequestDestination {
  id: string;
  name: string;
  standardServerId?: number;
  fourKServerId?: number;
  can4k: boolean;
}
export type SyncCategory =
  | 'history'
  | 'progress'
  | 'collection'
  | 'ratings'
  | 'watchlist'
  | 'lists'
  | 'scrobble';
export interface SyncPreferences {
  history: boolean;
  progress: boolean;
  collection: boolean;
  ratings: boolean;
  watchlist: boolean;
  lists: boolean;
  scrobble: boolean;
}
export const defaultSyncPreferences: SyncPreferences = {
  history: false,
  progress: false,
  collection: false,
  ratings: false,
  watchlist: false,
  lists: false,
  scrobble: false,
};
/** An adapter rejected a stable permission, identity or request-scope condition. */
export const requestDeliveryMessages = {
  'request-quota': 'This request exceeds your Seerr quota. For a show, you can request fewer seasons. A Coast admin can retry the original request when enough quota is available.',
  'request-covered': 'Seerr has no new requestable items in this selection. Check the existing requests and season availability.',
} as const;
export function isConfirmedRequestDenial(code: unknown) {
  return code === 'seerr.request-quota' || code === 'seerr.request-covered';
}
export function requestDestinationLock(mediaId: string, instanceId: string, serverId: number | null, is4k: boolean) {
  return `request:${mediaId}:${instanceId}:${serverId}:${is4k}`;
}
export class ProviderActionError extends Error {
  constructor(
    message: string,
    public code: 'permission' | 'identity' | 'invalid-request' | keyof typeof requestDeliveryMessages
  ) {
    super(message);
    this.name = 'ProviderActionError';
  }
}
