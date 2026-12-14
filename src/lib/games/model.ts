export interface GameCatalogueFacts {
  creditIdentity?:{imdbId?:string;checkedAt:string};
  creditsCheckedAt?:string;
  reviews?:{checkedAt:string;language:'english';items:import('#lib/media/details.js').Review[];summary?:{positive:number;negative:number;total:number;description?:string}};
  enrichment?:import('./enrichment').GameEnrichment;
  artwork?:import('#lib/artwork.js').ArtworkImages;
  gallery?:import('#lib/media/gallery.js').GalleryAsset[];
  steamGallery?:import('#lib/media/gallery.js').GalleryAsset[];
  groupingVersion?:number;
  detailsVersion?:number;
  detailsCheckedAt?:string;
  detailsIncomplete?:('timeToBeat'|'gallery'|'logos')[];
  gameType?:string;
  editionTitle?:string;
  screenshots?:string[];
  videos?:{id:string;name:string}[];
  certificates?:{rating:string;organization?:string}[];
  timeToBeat?:{hastily?:number;normally?:number;completely?:number;count?:number};
  status?: string;
  audience?: { score: number; votes?: number; scale: 100 };
  critics?: { score: number; votes?: number; scale: 100 };
  releaseDates?: { id: string; date?: string; label?: string; platform?: string }[];
}

import * as v from 'valibot';

export const gameStatuses = ['planned', 'in-progress', 'completed', 'paused', 'dropped'] as const;
export type GameStatus = (typeof gameStatuses)[number];
const label = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(250));
const labels = v.pipe(v.array(label), v.maxLength(50));
export const gameInputSchema = v.strictObject({
  title: label,
  overview: v.optional(v.pipe(v.string(), v.maxLength(5000))),
  releaseDate: v.optional(v.pipe(v.string(), v.isoDate(), v.check((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, 'Enter a valid release date.'))),
  platforms: v.optional(labels, []),
  genres: v.optional(labels, []),
  developers: v.optional(labels, []),
  publishers: v.optional(labels, []),
  identities: v.optional(v.pipe(v.array(v.strictObject({
    provider: v.pipe(v.string(), v.regex(/^[a-z][a-z0-9-]{0,49}$/)),
    externalId: label,
  })), v.maxLength(20), v.check((items) => new Set(items.map((item) => `${item.provider}:${item.externalId}`)).size === items.length, 'Provider identities must be unique.')), []),
});
const pastDate=v.pipe(v.string(),v.isoTimestamp(),v.check(value=>Number.isFinite(Date.parse(value))&&Date.parse(value)<=Date.now(),'Choose a valid date in the past.'));
export const playthroughInputSchema = v.pipe(v.strictObject({
  status: v.optional(v.picklist(['planned', 'in-progress']), 'planned'),
  platform: v.optional(label),
  repeat: v.optional(v.boolean(), false),
  startedAt:v.optional(pastDate),
}),v.check(input=>!input.startedAt||input.status==='in-progress','A start date requires an active playthrough.'));
export const markGamePlayedSchema=v.strictObject({playthroughId:v.optional(v.pipe(v.string(),v.uuid())),platform:v.optional(label),completedAt:v.optional(pastDate)});
export const startGameReplaySchema=v.strictObject({platform:v.optional(label),startedAt:v.optional(pastDate)});
export const playthroughUpdateSchema = v.pipe(v.strictObject({
  status: v.optional(v.picklist(gameStatuses)),
  progressPercent: v.optional(v.pipe(v.number(), v.finite(), v.minValue(0), v.maxValue(100))),
  completedAt: v.optional(v.pipe(v.string(), v.isoTimestamp(), v.check(
    value => Number.isFinite(Date.parse(value)) && Date.parse(value) <= Date.now(),
    'Choose a valid completion date in the past.',
  ))),
}), v.check((input) => input.status !== undefined || input.progressPercent !== undefined, 'Supply a status or progress percentage.'),
v.check(input => input.completedAt === undefined || input.status === 'completed', 'A completion date requires a completed playthrough.'));
export const gameSessionInputSchema = v.strictObject({
  // A caller-generated UUID makes retries safe without merging distinct sessions.
  id: v.pipe(v.string(), v.uuid()),
  minutesPlayed: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(1440)),
  playedAt: v.pipe(v.string(), v.isoTimestamp(), v.check((value) => Number.isFinite(Date.parse(value)) && Date.parse(value) <= Date.now(), 'Play sessions must have a valid date in the past.')),
  note: v.optional(v.pipe(v.string(), v.maxLength(2000))),
});
