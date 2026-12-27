// Where the trailer of a title is. Only one that stands in the library has any, and Coast asks its server for it, so it is only asked for once someone wants to see it.
import { api } from '#lib/ui/client.js';
import type { VideoCrop } from '#lib/playback/crop.js';
import { partOf, type Film } from './film';

/** An address is good for a day. */
const good = 12 * 3600_000;
const known = new Map<string, { at: number; film: Promise<Film | undefined> }>();

/** `undefined`: it has none. What could not be asked is asked again the next time. */
export function trailerOf(id: string): Promise<Film | undefined> {
  const before = known.get(id);
  if (before && Date.now() - before.at < good) return before.film;
  const film = api<{ url: string | null; crop?: VideoCrop | null }>(`media/${id}/trailer`, undefined, 'GET').then(({ url, crop }) => (url ? { src: url, part: partOf(crop) } : undefined));
  known.set(id, { at: Date.now(), film });
  film.catch(() => { if (known.get(id)?.film === film) known.delete(id); });
  return film;
}
/** One that did not play is looked up anew. */
export const forget = (id: string) => void known.delete(id);
/** Someone else is here now, and may be allowed something else. */
export const forgetAll = () => known.clear();
