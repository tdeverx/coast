import type { IconName } from 'coastal';
import type { MediaView } from '#lib/ui/types.js';

type Pictured = { poster?: string | null; backdrop?: string | null; artworkSources?: MediaView['artworkSources']; artwork?: MediaView['artwork'] };
const levels = ['episode', 'season', 'show'] as const;
/** The catalogue's largest size, at its own address or through the copies this server keeps of it. */
const largest = /(\/\/image\.tmdb\.org\/t\/p|^\/api\/v1\/artwork\/tmdb)\/original\//;

/**
 * Every picture there is to try for a title, best first. The next one is only asked for when the one before did not load.
 * First the one the server chose for it, which is the library's own or the one from the catalogue. Then the same sort of
 * picture from what it belongs to, an episode's season and then its series, and only after all of those the other sort.
 * An episode's own upright picture is a still of it, so it is a wide one. A level that has nothing is passed over.
 * The catalogue's wide pictures come as large as they were made, up to 3840 px across. Only what fills the screen (`whole`)
 * takes those: a card is asked for the size made for it, a tenth of the weight.
 */
export function picturesOf(item: Pictured, wide: boolean, whole = false): string[] {
  const own = wide ? item.backdrop : item.poster, other = wide ? item.poster : item.backdrop;
  const sources = levels.flatMap((level) => { const images = item.artworkSources?.[level]; return images ? [{ level, images }] : []; });
  const same = sources.flatMap(({ level, images }) => (wide ? [images.backdrop, images.thumb, level === 'episode' ? images.primary : undefined] : [level === 'episode' ? undefined : images.primary]));
  const rest = sources.flatMap(({ images }) => (wide ? [images.primary] : [images.backdrop, images.thumb, images.primary]));
  const mine = wide ? [item.artwork?.backdrop, item.artwork?.thumb] : [item.artwork?.primary];
  return [...new Set([own, ...mine, ...same, other, ...rest].filter((src): src is string => !!src).map((src) => (whole ? src : src.replace(largest, '$1/w1280/'))))];
}

const icons: Record<string, IconName> = {
  film: 'film', series: 'tv', season: 'tv', episode: 'tv', collection: 'collection',
  album: 'headphones', track: 'headphones', artist: 'headphones', book: 'book', comic: 'book', volume: 'book', game: 'gamepad',
};
/** What stands where a title has no picture: the sign of what it is. */
export const iconOf = (kind: string): IconName => icons[kind] ?? 'film';
