// What the pages for all movies or shows and for what was kept know of each title. Its card is asked for once it is about to be seen.

/** `0`: never played, `1`: begun or given up, `2`: seen. */
export type Seen = 0 | 1 | 2;
export type ShelfTitle = {
  id: string; name: string; year?: number;
  /** Of a show: of one episode. */
  minutes?: number;
  /** When it came into the library. */
  added: string;
  stars?: number; seen: Seen;
  /** Places in `genres` of the answer. */
  genres: number[];
};
/** From A to Z. */
export type ShelfAnswer = { titles: ShelfTitle[]; genres: string[] };

export type LaterTitle = {
  id: string; name: string; kind: 'movie' | 'show'; minutes?: number;
  /** It can be played. */
  here: boolean;
  /** Not out yet, and on which day it will be if anyone knows. */
  soon: boolean; on?: string;
  /** You asked for it, and how far that is. */
  asked?: 'pending' | 'approved' | 'processing' | 'available';
};
export type LaterAnswer = { titles: LaterTitle[] };

const named = (name: string) => name.replace(/^(?:The|A|An) (?=\S)/i, '').replace(/^[^\p{L}\p{N}]+/u, '');
/** What it is found by: without the article in front. */
export const byName = (a: { name: string }, b: { name: string }) => named(a.name).localeCompare(named(b.name), 'en', { numeric: true, sensitivity: 'base' }) || a.name.localeCompare(b.name, 'en');
/** The letter it stands under. Everything that begins with something else stands under one sign. */
export const letterOf = ({ name }: { name: string }) => { const first = named(name).normalize('NFD').charAt(0).toUpperCase(); return /\p{L}/u.test(first) ? first : '#'; };
