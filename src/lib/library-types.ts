import type { LibraryContent } from './library.js';
import { categoryEnabled, type MediumFeatures } from './experimental.js';

/** What the library is split by. Each has one list, asked for the same way wherever it is shown or counted. */
const lists = {
  movie: { category: 'screen', surface: 'watch', kind: 'movie', selection: 'all' },
  show: { category: 'screen', surface: 'watch', kind: 'show', selection: 'all' },
  music: { category: 'music', surface: 'listen', kind: 'album', selection: 'album' },
  book: { category: 'book', surface: 'read', kind: 'book', selection: 'all' },
  comic: { category: 'comic', surface: 'read', kind: 'comic', selection: 'all' },
  game: { category: 'game', surface: 'play', kind: 'all', selection: 'all' },
} as const;
export type LibraryType = keyof typeof lists;
export const libraryTypes = Object.keys(lists) as LibraryType[];
export const libraryTypeEnabled = (config: MediumFeatures, type: LibraryType) => categoryEnabled(config, lists[type].category);

/** The query of `library` for what is there of one type. */
export function libraryTypeQuery(type: LibraryType, more: { page?: number; sort?: 'title' | 'added'; segment?: 'continue' } = {}) {
  const { surface, kind, selection } = lists[type];
  return new URLSearchParams({ surface, selection, kind, scope: 'available', sort: more.sort ?? 'added', page: String(more.page ?? 1), ...(more.segment && { segment: more.segment }) });
}

/** Which type an address of the library is about, also one the classic interface made. */
export function libraryTypeOf(parameters: Pick<URLSearchParams, 'get'>): LibraryType | undefined {
  const kind = parameters.get('kind') ?? '', view = parameters.get('view') ?? parameters.get('surface') ?? '';
  if (kind in lists) return kind as LibraryType;
  if (view === 'listen' || ['album', 'artist', 'track', 'playlist'].includes(kind)) return 'music';
  if (view === 'play') return 'game';
  if (view === 'read') return 'book';
  return view === 'watch' ? 'movie' : undefined;
}

/** How many there are of one type, and one of them for its picture. Without `total` its source did not answer. */
/** `covers`: a few of it that have a poster, for a wall of them. */
export type LibraryTypeSummary = { type: LibraryType; total?: number; item?: LibraryContent['items'][number]; covers?: LibraryContent['items'] };
