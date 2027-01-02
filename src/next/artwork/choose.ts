// The pictures of one title someone picks from: which of them go where, and how the title looks with the ones they picked. Nothing is asked from here, and nothing is a look.
import { artworkSlots, type ArtworkOf, type ArtworkPicks, type ArtworkSlot } from '#lib/media/artwork-choice.js';
import type { GalleryAsset } from '#lib/media/gallery.js';
import type { MediaView } from '#lib/ui/types.js';
import { slots as said } from '../title/gallery';

export const names = Object.fromEntries(said.map(({ slot, label }) => [slot, label])) as Record<ArtworkSlot, string>;
/** Where the pictures of a title meet: its card upright, lying down and large, and the top of its page. */
export type Place = 'upright' | 'lying' | 'large' | 'page';
export const artworkHref = (id: string) => `/media/${id}/artwork`;
/** The kinds of title it can be done for. */
export const choosable = (kind: string | undefined) => ['movie', 'show', 'season', 'episode', 'collection'].includes(kind ?? '');
/** An episode stands everywhere with one wide picture of its own, and with the poster, the logo and the thumbnail of its show. */
export const slotsOf = (kind: string): ArtworkSlot[] => (kind === 'episode' ? ['backdrop'] : ['primary', 'backdrop', 'logo', 'thumb']);
export const placesOf = (kind: string): { value: Place; label: string }[] => [...(kind === 'episode' ? [] : [{ value: 'upright' as const, label: 'Portrait' }]), { value: 'lying', label: 'Landscape' }, { value: 'large', label: 'Large' }, { value: 'page', label: 'Hero' }];
/** Where a picture can be seen that was just picked. It stays where it is when it shows there too. */
export const placeFor = (slot: ArtworkSlot, kind: string, now: Place): Place => (slot === 'primary' ? 'upright' : slot === 'thumb' ? 'lying' : now === 'page' || (now === 'lying' && kind === 'episode') ? now : 'large');

const wide = ['backdrop', 'screenshot'];
/** All there is for one of them. A title nobody drew a thumbnail for can have one of its wide pictures as that. */
export function optionsOf(items: readonly GalleryAsset[], slot: ArtworkSlot, kind: string): GalleryAsset[] {
  const images = items.filter((one) => one.kind === 'image'), of = (types: string[]) => images.filter(({ artworkType }) => types.includes(artworkType));
  if (slot === 'backdrop') return of(kind === 'episode' ? [...wide, 'thumb'] : wide);
  const own = of([slot]);
  return own.length || slot !== 'thumb' ? own : of(wide);
}
/** One with how large it is, where the list knows that. */
export const sizedBy = (one: GalleryAsset | undefined, items: readonly GalleryAsset[]) => one && (items.find(({ id }) => id === one.id) ?? one);
export const sizeSaid = ({ width, height }: GalleryAsset) => (width && height ? `${width} × ${height}` : undefined);

/** The title as everyone would get it with these in place of its own, so its card and its page draw it the way they always do. */
export function dressed(item: MediaView, picked: ArtworkOf<GalleryAsset>): MediaView {
  const art = Object.fromEntries(artworkSlots.flatMap((slot) => (picked[slot] ? [[slot, picked[slot].url]] : []))) as ArtworkOf<string>;
  if (!Object.keys(art).length) return item;
  const own = item.kind === 'episode' || item.kind === 'season' || item.kind === 'show' ? item.kind : undefined;
  return {
    ...item, poster: art.primary ?? item.poster, backdrop: art.backdrop ?? item.backdrop, logo: art.logo ?? item.logo, artwork: { ...item.artwork, ...art },
    ...(own && item.artworkSources && { artworkSources: { ...item.artworkSources, [own]: { ...item.artworkSources[own], ...art } } }),
  };
}

/** What someone picked, by the ids. A slot that is missing is automatic: Coast picks that one itself, also when a better one comes along. */
export type Picked = ArtworkOf<string>;
export const changedIn = (now: Picked, saved: Picked): ArtworkSlot[] => artworkSlots.filter((slot) => now[slot] !== saved[slot]);
export const picksOf = (now: Picked, saved: Picked): ArtworkPicks => Object.fromEntries(changedIn(now, saved).map((slot) => [slot, now[slot] ?? null]));
