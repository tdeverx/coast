import type { ScreenKind, MediaCategory, Lifecycle, Progress } from '#lib/media/model.js';
import type { ArtworkImages } from '#lib/artwork.js';
import type { MusicKind } from '#lib/music/model.js';
export type MediaCardPresentation = Pick<
  MediaView,
  | 'id'
  | 'recommendationIds'
  | 'trackingProgress'
  | 'title'
  | 'captionTitle'
  | 'captionTitleHref'
  | 'durationLabel'
  | 'captionSubtitle'
  | 'captionSubtitleHref'
  | 'captionCredits'
  | 'captionActor'
  | 'captionActivity'
  | 'captionDate'
  | 'captionStatus'
  | 'year'
  | 'poster'
  | 'backdrop'
  | 'artwork'
  | 'artworkSources'
  | 'logo'
> & { kind: MusicKind | 'game' | 'person' | 'book' | 'comic' | 'collection'; href: string; /** It can be heard, whether or not it can be read here. */ listens?: boolean; connectionId?: string; workId?: string; artistId?: string; favourite?: boolean; collected?: boolean; entryId?: string; listContext?: {listId:string;entryId:string}; available?: boolean; watched?: boolean; rating?: number | null; attribution?: {label:string;href:string} };
/** A server item can be displayed before it has a shared catalogue destination. */
export type MediaCardDisplay = Omit<MediaCardPresentation,'kind'|'href'> & {kind:MediaKind|MediaCardPresentation['kind'];href:null};
/** Canonical identity presentation without artwork, access or personal state. */
export type WorkSummary = Pick<MediaCardPresentation, 'id'|'title'|'year'|'attribution'> & {kind: MediaKind|MediaCardPresentation['kind']};
export type MediaHeroPresentation = MediaCardPresentation &
  Pick<MediaView, 'overview' | 'genres' | 'runtimeMinutes' | 'certification'>;
export type MediaCardShape = 'poster' | 'square' | 'circle' | 'fanart' | 'banner';
export type MediaCardArtwork =
  | 'auto'
  | 'none'
  | 'primary'
  | 'backdrop'
  | 'thumb'
  | 'banner'
  | 'screenshot';
export type MediaCardOverlay = 'none' | 'logo' | 'art' | 'disc';
export type MediaKind = ScreenKind;
export type ArtworkLevel = 'show' | 'season' | 'episode';
export type ArtworkPriority =
  | 'episode-season-show'
  | 'episode-show-season'
  | 'season-episode-show'
  | 'season-show-episode'
  | 'show-season-episode'
  | 'show-episode-season';
export interface MediaRowStyle {
  artworkPriority?: ArtworkPriority;
  shape: MediaCardShape;
  artworkStyle: MediaCardArtwork;
  overlay: MediaCardOverlay;
}
export interface MediaView {
  recommendationIds?: string[];
  id: string;
  kind: MediaKind;
  title: string;
  entryId?: string;
  listContext?: { listId: string; entryId: string };
  sequence?: import('#lib/media/sequence.js').SequenceContext;
  captionTitle?: string;
  captionTitleHref?: string;
  captionSubtitle?: string;
  captionSubtitleHref?: string;
  captionCredits?: {name:string;href?:string}[];
  captionActivity?: {/** The whole title, where the card stands for a part of it. */rootId?:string;episodes?:number;/** The stars given, for a rating. */rating?:number;id:string;occurredAt:string;dateKnown:boolean;kind:string;action?:string;detail?:string;myReaction?:string|null};
  captionActor?: {username:string;avatar?:string|null;status?:import('#lib/social/status.js').ActivityStatus;profileHref?:string|null};
  captionDate?:string;
  captionEpisodeRun?: boolean;
  captionStatus?:{label:string;icon:'check'|'clock'|'close';tone:'positive'|'pending'|'negative'};
  originalTitle?: string | null;
  overview?: string | null;
  year?: number | null;
  releaseDate?: string | null;
  firstAiredAt?: string | null;
  runtimeMinutes?: number | null;
  durationLabel?: string;
  poster?: string | null;
  backdrop?: string | null;
  artworkSources?: Partial<Record<ArtworkLevel, ArtworkImages>>;
  logo?: string | null;
  artwork?: ArtworkImages;
  genres?: string[];
  /** Display labels resolved from the stored genres and title-specific tags. */
  topics?: string[];
  certification?: string | null;
  certificationHref?: string;
  source?: string;
  category?: MediaCategory;
  status?: Lifecycle | null;
  trackingProgress?: Progress;
  canOpen?: boolean;
  playbackPending?: boolean;
  queued?: boolean;
  available: boolean;
  availableSources?: string[];
  progress: number;
  duration: number;
  watched: boolean;
  playCount: number;
  watchlist: boolean;
  favourite: boolean;
  collected: boolean;
  dropped: boolean;
  rewatchStartedAt?: string | null;
  trackingParents?: {
    id: string;
    kind: MediaKind;
    title: string;
    dropped: boolean;
  }[];
  rating: number | null;
  completedEpisodes?: number;
  totalEpisodes?: number;
  seasonNumber?: number;
  episodeNumber?: number;
  showId?: string;
  showTitle?: string;
  /** The name of its season, where that is a title of its own. */
  seasonTitle?: string;
  /** The show with that title, when it has a page of its own. */
  seasonShowId?: string;
  seasonId?: string;
  tmdbId?: string;
  trailer?: string | null;
  requestable?: boolean;
}
export interface PlaybackView {
  segments?: import('#lib/playback/credits.js').PlaybackSegment[];
  chapters?: import('#lib/playback/credits.js').PlaybackChapter[];
  initialCrop?: import('#lib/playback/crop.js').VideoCrop | null;
  shareId?: string;
  measureSharePlayback?: boolean;
  mediaType?: 'audio' | 'video';
  sequence?: import('#lib/media/sequence.js').SequenceContext;
  detail: string;
  nowPlaying?: { seriesTitle?: string; episodeCode?: string; artist?: string; album?: string };
  id: string;
  mediaId: string;
  title: string;
  artwork?: string | null;
  /** The one that fills a screen until the picture itself is there. `artwork` stands upright. */
  backdrop?: string | null;
  url: string;
  kind: 'direct' | 'hls';
  startSeconds: number;
  durationSeconds: number;
  canFallback?: boolean;
  provider: string;
  edition?: string;
  defaultSubtitleIndex: number | null;
  subtitlePrompt: boolean;
  quality?: import('#lib/playback/quality.js').PlaybackQualityInfo;
  startPaused?: boolean;
  handoff?: boolean;
  playedBeforeRefresh?: number;
  /** It is on in their own mix, like a channel: it can be held, and not gone along. */
  mix?: boolean;
  subtitles: import('#lib/playback/subtitles.js').SubtitleTrack[];
  sources: { id: string; label: string; edition?: string }[];
}
