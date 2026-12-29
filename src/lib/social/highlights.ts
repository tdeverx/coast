import type { ShelfItem } from '#lib/ui/shelves/types.js';

/** Everything needed by the short rows on Friends, with a single card for each title. */
export type Highlights = {
  week: { id: string; people: string[] }[];
  sent: { id: string; workId: string; username: string; /** What they said about it. */ note?: string }[];
  review?: string;
  /** Friends who are at your place in a show, one episode ahead of you or one behind. The latest first. */
  near: { id: string; username: string; step: 'same' | 'ahead' | 'behind' }[];
  /** The last thing you and a friend watched in a party, once that is three weeks ago. The longest ago first. */
  nights: { id: string; username: string; at: string }[];
  titles: Record<string, ShelfItem>;
};
