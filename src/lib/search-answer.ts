import type { ShelfItem } from '#lib/ui/shelves/types.js';

/** by hand: as many pages as anyone goes on looking outside */
export const SEARCH_PAGES = 10;
/** What `search` on Coast's server answers. `yours`: which of them someone has something with. `more`: there is another page. */
export type SearchAnswer = { items: ShelfItem[]; yours: string[]; failed: boolean; more: boolean };
