import type { MediaCardPresentation, MediaHeroPresentation } from '#lib/ui/types.js';
import { comicCoverUrl } from './cover';
import type { ReadingKind, ReadingProvider, ReadingState } from './model';
export type ReadingDisplay = {
  id: string; kind: ReadingKind; provider: ReadingProvider; externalId: string;
  title: string; authors: string[]; subjects: string[]; topics?: string[]; sourceUrl: string;
  backdropUrl?: string | null;
  overview?: string | null; coverUrl?: string | null; publishedYear?: number | null;
  editionIds?: string[]; releaseDate?: string | null;
  available?: boolean;
  artwork?:import('#lib/artwork.js').ArtworkImages;
  hasEditions?: boolean;
  shelfEligible?: boolean;
  pageCount?: number | null; seriesTitle?: string | null; issueNumber?: string | null;
};
export type ReadingCardMetadata = Pick<ReadingDisplay, 'id' | 'kind' | 'title' | 'authors'> & Partial<Pick<ReadingDisplay, 'artwork' | 'available' | 'provider' | 'backdropUrl' | 'coverUrl' | 'publishedYear' | 'seriesTitle' | 'issueNumber' | 'sourceUrl'>>;
export type ReadingProgressView = {
  state: ReadingState; page: number; totalPages: number | null;
  startedAt: Date | string | null; completedAt: Date | string | null;
};
export type ReadingDetailData = {
  kind: ReadingKind; item: ReadingDisplay; remote: boolean; shelfKind?: ReadingKind | null;
  progress: ReadingProgressView | null;
  relationships: { favourite: boolean; watchlist: boolean; collected: boolean };
  rating: number | null;
};
export const readingLabel = (kind: ReadingKind) => kind === 'book' ? 'Books' : 'Comics';
export const readingProviderLabel = (provider: ReadingProvider) => provider === 'openlibrary' ? 'Open Library' : 'Comic Vine';
export function readingCard(item: ReadingCardMetadata, href = `/media/${item.id}`, progress?: ReadingProgressView | null, canonical = true): MediaCardPresentation {
  const issue = item.seriesTitle && item.issueNumber ? `${item.seriesTitle} #${item.issueNumber}` : undefined;
  const subtitle = issue && issue !== item.title.trim() ? issue : item.authors.join(' · ');
  return {
    id: item.id, kind: item.kind, title: item.title, href,
    workId: canonical ? item.id : undefined,
    poster: comicCoverUrl(item.coverUrl), backdrop: item.backdropUrl, artwork:item.artwork,logo:item.artwork?.logo, year: item.publishedYear, available: item.available ?? false,
    ...(progress ? { watched: progress.state === 'completed', trackingProgress: { unit: 'pages' as const, value: progress.page, ...(progress.totalPages ? { total: progress.totalPages } : {}) } } : {}),
    captionSubtitle: subtitle || (issue ? undefined : item.kind === 'book' ? 'Book' : 'Comic'),
    attribution: item.provider === 'comic-vine' || (!item.provider && item.sourceUrl?.startsWith('https://comicvine.gamespot.com/')) ? { label: 'Comic Vine', href: item.sourceUrl ?? 'https://comicvine.gamespot.com' } : undefined,
  };
}
export function readingHref(item: Pick<ReadingDisplay,'id'|'provider'|'externalId'>, remote = false) {
  return remote ? `/media/${item.provider}/${item.externalId}` : `/media/${item.id}`;
}
export function readingHero(item: ReadingDisplay, remote = false): MediaHeroPresentation {
  const href = readingHref(item,remote);
  return { ...readingCard(item, href, undefined, !remote), id: `${item.kind}:${item.id}`, overview: item.overview, genres: item.subjects };
}
export function readingFacts(item: ReadingDisplay) {
  return [
    ...(item.authors.length ? [{ label: 'Authors', value: item.authors.join(', ') }] : []),
    ...(item.publishedYear ? [{ label: 'First published', value: String(item.publishedYear) }] : []),
    ...(item.pageCount ? [{ label: 'Pages', value: item.pageCount.toLocaleString() }] : []),
    ...(item.seriesTitle ? [{ label: 'Series', value: item.seriesTitle }] : []),
    ...(item.issueNumber ? [{ label: 'Issue', value: item.issueNumber }] : []),
    ...(item.subjects.length ? [{ label: 'Subjects', value: item.subjects.join(', ') }] : []),
    { label: 'Metadata', value: readingProviderLabel(item.provider) },
  ];
}
