import type { MediaView } from '#lib/ui/types.js';
import type { GalleryAsset } from './gallery';

/** The pictures of a title that its cards and the top of its page are made of. */
export const artworkSlots = ['primary', 'backdrop', 'logo', 'thumb'] as const;
export type ArtworkSlot = (typeof artworkSlots)[number];
export type ArtworkOf<Value> = Partial<Record<ArtworkSlot, Value>>;
/** `item` is the title as it is without anything an admin picked for it, `automatic` are the pictures it then has, and `saved` what was picked for everyone. */
export type ArtworkChoice = { item: MediaView; automatic: ArtworkOf<GalleryAsset>; saved: ArtworkOf<GalleryAsset> };
/** What to change, by the id a picture has in the gallery. `null` goes back to automatic, and a slot that is left out stays as it is. */
export type ArtworkPicks = ArtworkOf<string | null>;
