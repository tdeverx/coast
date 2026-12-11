import * as v from 'valibot';

export const initialReadingBookmarkCycle = '00000000-0000-0000-0000-000000000000';
export type ReadingRereadRestore = {
  bookmarkCycle: string;
  page: number;
  totalPages: number | null;
  startedAt: string | null;
  completedAt: string;
};

export const readingKinds = ['book', 'comic'] as const;
export type ReadingKind = (typeof readingKinds)[number];
export type ReadingProvider = 'openlibrary' | 'comic-vine';
export const readingStates = ['planned', 'reading', 'completed', 'paused', 'dropped'] as const;
export type ReadingState = (typeof readingStates)[number];
export const comicFormats = ['cbz', 'cbr', 'cb7', 'cbt'] as const;
export const readingFormats = ['pdf', 'epub', ...comicFormats] as const;
export type ReadingFormat = (typeof readingFormats)[number];
export type ComicFormat = (typeof comicFormats)[number];
export const readingPrepareSchema=v.variant('source',[
  v.strictObject({source:v.literal('linked'),fromBeginning:v.optional(v.literal(true))}),
  v.strictObject({source:v.literal('local'),format:v.picklist(readingFormats),edition:v.pipe(v.string(),v.regex(/^[a-f0-9]{64}$/)),fromBeginning:v.optional(v.literal(true))}),
  v.strictObject({source:v.literal('jellyfin'),connectionId:v.pipe(v.string(),v.uuid()),externalId:v.pipe(v.string(),v.regex(/^[a-f0-9-]{32,36}$/i)),fromBeginning:v.optional(v.literal(true))}),
]);
export type ReadingPrepareInput=v.InferOutput<typeof readingPrepareSchema>;
export const readingFileAccept = '.pdf,.epub,.cbz,.zip,.cbr,.rar,.cb7,.7z,.cbt';
export const readingFileLabel = 'PDF, EPUB, CBZ/ZIP, CBR/RAR, CB7/7z or CBT';
const readerPage = v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(100000));
/** EPUB uses a canonical fragment identifier, never a layout-dependent page number. */
export const readingLocationSchema = v.variant('format', [
  v.strictObject({ format: v.literal('pdf'), page: readerPage, total: readerPage }),
  v.strictObject({ format: v.literal('cbz'), page: readerPage, total: readerPage }),
  v.strictObject({ format: v.literal('cbr'), page: readerPage, total: readerPage }),
  v.strictObject({ format: v.literal('cb7'), page: readerPage, total: readerPage }),
  v.strictObject({ format: v.literal('cbt'), page: readerPage, total: readerPage }),
  v.strictObject({ format: v.literal('epub'), cfi: v.pipe(v.string(), v.maxLength(2000), v.regex(/^epubcfi\([^\u0000-\u001f]*\)$/)), fraction: v.pipe(v.number(), v.minValue(0), v.maxValue(1)) }),
]);
export type ReadingLocation = v.InferOutput<typeof readingLocationSchema>;
/** EPUB fractions depend on viewport layout; the CFI is the synchronized identity. */
export function sameReadingLocation(a: ReadingLocation | null | undefined, b: ReadingLocation | null | undefined) {
  if (!a || !b) return a === b;
  return a.format === b.format && (a.format === 'epub' && b.format === 'epub'
    ? a.cfi === b.cfi : a.format !== 'epub' && b.format !== 'epub' && a.page === b.page && a.total === b.total);
}
export function readingFraction(location: ReadingLocation | null | undefined) {
  return location ? location.format === 'epub' ? location.fraction : location.page / location.total : 0;
}
export function readingLocationLabel(location: ReadingLocation | null | undefined) {
  return !location ? 'Reading' : location.format === 'epub' ? `${Math.round(location.fraction * 100)}% read` : `Page ${location.page} of ${location.total}`;
}
export function readingFormat(filename: string): ReadingFormat | null {
  const extension = filename.toLowerCase().split('.').pop();
  // ZIP comics use the same decoder and numbered-page contract as CBZ.
  if (extension === 'zip') return 'cbz';
  if (extension === 'rar') return 'cbr';
  if (extension === '7z') return 'cb7';
  return readingFormats.includes(extension as ReadingFormat) ? extension as ReadingFormat : null;
}
export type ReadingSessionView = {
  /** Disposable viewer sessions never write the source owner's private progress. */
  shared?:boolean;
  kind: ReadingKind;
  id: string; workId: string; title: string; format: ReadingFormat; edition: string;
  location: ReadingLocation | null; url: string | null; source: 'local' | 'jellyfin';
  manifest?: string;
};
export const READING_PROVIDER_PAGE_LIMIT = 1000;
export const openLibraryIdSchema = v.pipe(v.string(), v.regex(/^OL[1-9][0-9]{0,19}W$/));
export const openLibraryEditionIdSchema = v.pipe(v.string(), v.regex(/^OL[1-9][0-9]{0,19}M$/));
export const comicVineIdSchema = v.pipe(v.string(), v.regex(/^4000-[1-9][0-9]{0,14}$/), v.check(id => Number.isSafeInteger(Number(id.slice(5)))));
/** A reading reference identifies a work or issue, never an edition or a Comic Vine series. */
export const readingReferenceSchema = v.variant('kind', [
  v.strictObject({ kind: v.literal('book'), externalId: openLibraryIdSchema }),
  v.strictObject({ kind: v.literal('comic'), externalId: v.union([comicVineIdSchema, openLibraryIdSchema]) }),
]);
export const readingIdentitySchema = v.variant('provider', [
  v.strictObject({ provider: v.literal('openlibrary'), externalId: openLibraryIdSchema }),
  v.strictObject({ provider: v.literal('comic-vine'), externalId: comicVineIdSchema }),
]);
export type ReadingIdentity = v.InferOutput<typeof readingIdentitySchema>;
export const readingGroupSchema=v.strictObject({provider:v.literal('comic-vine'),externalId:v.pipe(v.string(),v.regex(/^4050-[1-9][0-9]{0,14}$/)),title:v.pipe(v.string(),v.minLength(1),v.maxLength(500))});
export type ReadingGroupReference=v.InferOutput<typeof readingGroupSchema>;
export const readingProviderForId = (id: string): ReadingProvider => id.startsWith('OL') ? 'openlibrary' : 'comic-vine';

/** Subjects can mix adaptations, prose editions and books about comics. Be conservative. */
export function openLibraryKind(subjects: string[], title = ''): ReadingKind {
  const labels = subjects.map(subject => subject.trim().toLowerCase());
  const study = /\b(?:history and criticism|criticism and interpretation|study and teaching|bibliograph(?:y|ies)|encyclopedias?|authorship|drawing technique)\b/;
  if (labels.some(subject => study.test(subject)) || /^(?:the )?(?:history of|studies? (?:of|in)|guide to|understanding)\b/i.test(title.trim())) return 'book';
  // Explicit work titles distinguish a graphic adaptation even when inherited subjects include prose.
  if (/\b(?:a|the) graphic novel\b|\b(?:graphic novel|manga|comic(?: book)?) (?:adaptation|edition|version)\b|\(\s*(?:graphic novel|manga|comic(?: book)?)\s*\)/i.test(title)) return 'comic';
  const medium = /^(?:comic books?(?:, strips, etc\.?)?|comics|comic strips|graphic novels?|manga|bandes dessin[ée]es)(?:$|\s*--\s*)/;
  if (!labels.some(subject => medium.test(subject))) return 'book';
  // A comic tag mixed into ordinary prose subjects is not enough to reclassify the work.
  if (labels.some(subject => !medium.test(subject) && /^(?:[\p{L}'’-]+\s+)*(?:fiction|novels?|short stories|prose)(?:$|\s*[,;-])/u.test(subject))) return 'book';
  return 'comic';
}

export type ReadingCredit={name:string;role:string};
export interface ReadingCatalogueFacts {
  openLibrary?: {
    languages?: string[];
    publishers?: string[];
    editionCount?: number;
    firstPublished?: string;
    editionSample?: { id: string; title: string; languages?: string[]; publishers?: string[] }[];
  };
  comicVine?: { credits?: ReadingCredit[]; coverDate?: string; concepts?: string[]; subjects?: string[]; publisher?: string };
}
export interface ReadingMetadata {
  provider: ReadingProvider;
  externalId: string;
  kind: ReadingKind;
  title: string;
  overview?: string;
  coverUrl?: string;
  sourceUrl: string;
  authors: string[];
  /** Provider roles retain their source identity. */
  credits?: ReadingCredit[];
  facts?: ReadingCatalogueFacts;
  subjects: string[];
  publishedYear?: number;
  releaseDate?: string;
  pageCount?: number;
  seriesTitle?: string;
  issueNumber?: string;
  editionIds?: string[];
  /** Explicit provider cross-references only; titles and ISBN edition groups are not identities. */
  identities?: ReadingIdentity[];
  group?: ReadingGroupReference;
}

export interface ReadingPage {
  items: ReadingMetadata[];
  total: number;
  nextPage: number | null;
  page: number;
}
export type ReadingEdition={externalId:string;title:string;sourceUrl:string;coverUrl?:string;published?:string;publishers:string[];pageCount?:number};

/** Provider descriptions are displayed as escaped text, never HTML. */
export function readingPlainText(value: string): string {
  const entities: Record<string, string> = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
    ndash: '–', mdash: '—', hellip: '…', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”',
  };
  return value
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
      if (!entity.startsWith('#')) return entities[entity.toLowerCase()] ?? match;
      const point = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
      return point > 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff)
        ? String.fromCodePoint(point) : '';
    })
    .replace(/<!--[^]*?(?:-->|$)/g, ' ')
    .replace(/<(script|style)\b[^>]*>[^]*?(?:<\/\1\s*>|$)/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
