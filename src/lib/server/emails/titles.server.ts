// What an email says about a title, and its pictures.
import { mediaViewsForIds } from '#lib/server/queries/media.js';
import type { MediaView } from '#lib/ui/types.js';
import type { Reader } from './kinds.server';
import { artFor, type Art, type Pictured } from './art.server';
import { long } from './times';
import type { Title } from './words';

/** How long it is, or 0 where nobody knows. */
export const knownMinutes = ({ runtimeMinutes, duration }: Pick<MediaView, 'runtimeMinutes' | 'duration'>) => runtimeMinutes || Math.round(duration / 60) || 0;
/** `seasons`: how many of a show can be watched. */
export function aboutOf(item: MediaView, seasons?: number) {
  const minutes = knownMinutes(item), rest = item.kind === 'show' ? (seasons ? `${seasons} ${seasons === 1 ? 'season' : 'seasons'}` : '') : minutes ? long(minutes) : item.year ? String(item.year) : '';
  return [{ movie: 'Movie', show: 'Show', episode: 'Episode' }[item.kind as string] ?? '', rest].filter(Boolean).join(', ');
}
type Shape = 'top' | 'ticket' | 'row' | 'poster' | 'wide';
export const titleOf = async (reader: Reader, item: MediaView, shapes: Shape[], art: Art = artFor(reader.id), seasons?: number): Promise<Title> => ({
  name: item.showTitle && item.kind === 'episode' ? item.showTitle : item.title, about: aboutOf(item, seasons), href: reader.at(`/media/${item.id}`),
  ...Object.fromEntries(await Promise.all(shapes.map(async (shape) => [shape, await (art[shape] as (item: Pictured) => Promise<unknown>)(item)]))),
});
/** Those of `ids` this account may see, in that order, the first one with its picture for the top. */
export async function titlesOf(reader: Reader, ids: string[], shapes: Shape[] = ['row'], first: Shape[] = ['top']) {
  const cards = new Map((await mediaViewsForIds(reader.id, [...new Set(ids)])).map((item) => [item.id, item])), art = artFor(reader.id);
  const all: { id: string; item: MediaView; title: Title }[] = [];
  for (const id of ids) { const item = cards.get(id); if (item) all.push({ id, item, title: await titleOf(reader, item, all.length ? shapes : [...new Set([...first, ...shapes])], art) }); }
  return all;
}
