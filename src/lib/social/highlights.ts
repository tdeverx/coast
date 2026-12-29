import type { ShelfItem } from '#lib/ui/shelves/types.js';

/** Everything needed by the short rows on Friends, with a single card for each title. */
export type Highlights = {
  week: { id: string; people: string[] }[];
  sent: { id: string; workId: string; username: string }[];
  review?: string;
  titles: Record<string, ShelfItem>;
};
