import type { IconName } from 'coastal';
import { greyed, isMarked, unmarked } from 'coastal/plain';
import { sizedArtwork } from '#lib/media/artwork-sizes.js';
import type { MediaView } from '#lib/ui/types.js';

/** What says whether something is there. What leaves it out is taken as there. */
export type Standing = { available?: boolean; canOpen?: boolean; kind?: string; collected?: boolean; listens?: boolean };
/** It cannot be played, read or opened from here. A game someone has counts as there, wherever it runs. */
export const isMissing = ({ available, canOpen, kind, collected, listens }: Standing) => !listens && (available === false || canOpen === false) && !(kind === 'game' && collected);
/** What is there before what is missing, and otherwise as they were: for what fills the page with one of several, so it is only grey when all of them are. */
export const hereFirst = <Item extends Standing>(items: readonly Item[]): Item[] => [...items.filter((one) => !isMissing(one)), ...items.filter(isMissing)];
/** These pictures, for this title. Every picture of one that is missing carries the kit's mark, and the setting decides whether that is seen. For a title that borrows them from another. */
export const picturedAs = (arts: string | readonly string[] | null | undefined, item: Standing): string[] => { const all = arts ? [arts].flat() : []; return all.map(isMissing(item) ? greyed : unmarked); };
/** Another size of it, with its mark. */
const resized = (src: string, to: (src: string) => string) => (isMarked(src) ? greyed(to(unmarked(src))) : to(src));

type Pictured = { poster?: string | null; backdrop?: string | null; artworkSources?: MediaView['artworkSources']; artwork?: MediaView['artwork'] } & Standing;
const levels = ['episode', 'season', 'show'] as const;
/** The catalogue's largest size, at its own address or through the copies this server keeps of it. */
const largest = /(\/\/image\.tmdb\.org\/t\/p|^\/api\/v1\/artwork\/tmdb)\/original\//;

/**
 * Every picture there is to try for a title, best first. The next one is only asked for when the one before did not load.
 * First the one the server chose for it, which is the library's own or the one from the catalogue. Then the same sort of
 * picture from what it belongs to, an episode's season and then its series, and only after all of those the other sort.
 * An episode's own upright picture is a still of it, so it is a wide one. A level that has nothing is passed over.
 * One of a title that is missing is marked, see `picturedAs`.
 * `as` says how large it is shown: a `card` gets the size the server draws for cards, `large` one for a card as wide as a
 * hero's, and only what fills the screen gets the `whole` picture, which is up to 3840 px across.
 */
export function picturesOf(item: Pictured, wide: boolean, as: 'card' | 'large' | 'whole' = 'card'): string[] {
  const own = wide ? item.backdrop : item.poster, other = wide ? item.poster : item.backdrop;
  const sources = levels.flatMap((level) => { const images = item.artworkSources?.[level]; return images ? [{ level, images }] : []; });
  const same = sources.flatMap(({ level, images }) => (wide ? [images.backdrop, images.thumb, level === 'episode' ? images.primary : undefined] : [level === 'episode' ? undefined : images.primary]));
  const rest = sources.flatMap(({ images }) => (wide ? [images.primary] : [images.backdrop, images.thumb, images.primary]));
  const mine = wide ? [item.artwork?.backdrop, item.artwork?.thumb] : [item.artwork?.primary];
  return picturedAs([...new Set([own, ...mine, ...same, other, ...rest].filter((src): src is string => !!src).map((src) => (as === 'whole' ? src : as === 'large' ? wideOf(src) : cardOf(src))))], item);
}
const screen = new Set(['movie', 'show', 'season', 'episode', 'collection']);
/**
 * Every picture to try for a card that lies down, best first: the thumbnail of a title, which has its name on it. Only an
 * episode shows a picture of its own, and the thumbnail of its show where it has none. What the server filled in from the
 * show doesn't count as its own. Behind words, across a page and in the guide, which cuts a card to its time, it is
 * `picturesOf`: there a name on the picture would stand double or in half.
 */
export function thumbsOf(item: Pictured): string[] {
  const rest = picturesOf(item, true);
  if (!screen.has(item.kind ?? '')) return rest;
  const { episode, season, show } = item.artworkSources ?? {};
  const first = item.kind === 'episode' ? [episode?.backdrop, episode?.thumb, episode?.primary, show?.thumb, item.artwork?.thumb]
    : item.kind === 'season' ? [season?.thumb, show?.thumb, item.artwork?.thumb] : [item.artwork?.thumb];
  return [...new Set([...picturedAs(first.filter((src): src is string => !!src).map(cardOf), item), ...rest])];
}
/** The upright ones for an episode among titles: its show's poster, or its season's where the show has none. For anything else its own. */
export const showPictures = (item: Pictured): string[] => picturesOf({ ...item, poster: item.artworkSources?.show?.primary ?? item.artworkSources?.season?.primary ?? item.poster }, false);
/** It has a wide picture of its own, so there is something to show when its card gets wide. */
export const isWide = ({ backdrop, artwork, artworkSources }: Pictured) => !!(backdrop ?? artwork?.backdrop ?? artwork?.thumb) || levels.some((level) => !!(artworkSources?.[level]?.backdrop ?? artworkSources?.[level]?.thumb));
/** What a collection has behind it across the page: its own wide picture, then one of each of its titles, those that are there first. */
export const setPictures = (set: Pictured, members: readonly Pictured[]) => hereFirst([set, ...members].filter(isWide)).flatMap((one) => picturesOf(one, true, 'whole').slice(0, 1));
/** A wide picture of it as large as a card's, for what stands beside a story. One that only has a cover has none. */
export const stillOf = (item: Pictured | null | undefined) => (item && isWide(item) ? picturesOf(item, true, 'large')[0] : undefined);
const wideOf = (src: string) => src.replace(largest, '$1/w1280/');
/** One picture as large as a card shows it. From a source the server keeps no copies of, it comes as wide as a card needs. */
export const cardOf = (src: string) => resized(src, (own) => sizedArtwork(wideOf(own), 'card') ?? wideOf(own));
/** The same for one that may not be there, like what a friend is watching. */
export const smallOf = (src: string | null | undefined) => (src ? cardOf(src) : undefined);
/** One in a note, which over a film also lies along the whole foot of the screen. */
export const largeOf = (src: string | null | undefined) => (src ? wideOf(src) : undefined);

const size = /([?&])size=card\b/;
/** Smaller ones of the same picture, the best first: what the kit shows until the picture itself is in. */
export function softerOf(src: string): string[] {
  if (size.test(src)) return [src.replace(size, '$1size=tiny')];
  const card = sizedArtwork(wideOf(src), 'card');
  return card ? [card, card.replace(size, '$1size=tiny')] : [];
}

const icons: Record<string, IconName> = {
  film: 'film', series: 'tv', season: 'tv', episode: 'tv', collection: 'collection',
  album: 'music', track: 'music', artist: 'music', book: 'book', comic: 'comic', volume: 'book', game: 'gamepad',
};
/** What stands where a title has no picture: the sign of what it is. */
export const iconOf = (kind: string): IconName => icons[kind] ?? 'film';
