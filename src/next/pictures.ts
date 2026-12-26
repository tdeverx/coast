import type { IconName } from 'coastal';
import type { MediaView } from '#lib/ui/types.js';

type Pictured = { poster?: string | null; backdrop?: string | null; artworkSources?: MediaView['artworkSources']; artwork?: MediaView['artwork'] };
const levels = ['episode', 'season', 'show'] as const;

/**
 * Every picture there is to try for a title, best first. The next one is only asked for when the one before did not load.
 * First the one the server chose for it, which is the library's own or the one from the catalogue. Then the same sort of
 * picture from what it belongs to, an episode's season and then its series, and only after all of those the other sort.
 * An episode's own upright picture is a still of it, so it is a wide one. A level that has nothing is passed over.
 */
export function picturesOf(item: Pictured, wide: boolean): string[] {
  const own = wide ? item.backdrop : item.poster, other = wide ? item.poster : item.backdrop;
  const sources = levels.flatMap((level) => { const images = item.artworkSources?.[level]; return images ? [{ level, images }] : []; });
  const same = sources.flatMap(({ level, images }) => (wide ? [images.backdrop, images.thumb, level === 'episode' ? images.primary : undefined] : [level === 'episode' ? undefined : images.primary]));
  const rest = sources.flatMap(({ images }) => (wide ? [images.primary] : [images.backdrop, images.thumb, images.primary]));
  const mine = wide ? [item.artwork?.backdrop, item.artwork?.thumb] : [item.artwork?.primary];
  return [...new Set([own, ...mine, ...same, other, ...rest].filter((src): src is string => !!src))];
}

const icons: Record<string, IconName> = {
  film: 'film', series: 'film', season: 'film', episode: 'film', collection: 'collection',
  album: 'headphones', track: 'headphones', artist: 'headphones', book: 'book', comic: 'book', volume: 'book', game: 'gamepad',
};
/** What stands where a title has no picture: the sign of what it is. */
export const iconOf = (kind: string): IconName => icons[kind] ?? 'film';
