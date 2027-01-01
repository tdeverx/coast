// The pictures others have of a title: which sort each one is, and how one stands at the top once it was pressed. Nothing is asked from here, and nothing is a look.
import type { Featured } from 'coastal';
import { artworkTypes } from '#lib/artwork.js';
import { gameLogoUrl } from '#lib/games/artwork.js';
import type { GalleryAsset, GalleryTarget } from '#lib/media/gallery.js';

/** `scene`: a wide one. A `poster` stands upright, and a `logo` is its name as a picture, see-through round it. */
export type Sort = 'scene' | 'poster' | 'logo';
/** `art` is as large as a card needs it, `whole` is all of it. `behind`: a wide one, for a logo to stand on. `size`: how many pixels all of it has, where that is known. */
export type Picture = { id: string; sort: Sort; name: string; art: string; whole: string; behind?: string; size?: string };
export const sorts: Record<Sort, { one: string; many: string }> = { scene: { one: 'Image', many: 'Images' }, poster: { one: 'Poster', many: 'Posters' }, logo: { one: 'Logo', many: 'Logos' } };

const sortOf = ({ artworkType: type }: GalleryAsset): Sort => (type === 'primary' ? 'poster' : artworkTypes[type].contain ? 'logo' : 'scene');
/** Each sort by itself, in the order they came. Any kind of title has them once there is more than its cover, which stands on its page already. */
export function picturesIn(items: GalleryAsset[]): Record<Sort, Picture[]> {
  const all: Record<Sort, Picture[]> = { scene: [], poster: [], logo: [] };
  if (items.filter(({ kind }) => kind === 'image').length > 1) for (const one of items) {
    if (one.kind !== 'image') continue;
    const sort = sortOf(one), list = all[sort], logo = sort === 'logo';
    list.push({ id: one.id, sort, name: `${sorts[sort].one} ${list.length + 1}`, art: logo ? gameLogoUrl(one.image)! : one.image, whole: logo ? gameLogoUrl(one.url)! : one.url, size: one.width && one.height ? `${one.width} × ${one.height}` : undefined });
  }
  const behind = all.scene[0]?.art;
  return { ...all, logo: all.logo.map((one) => ({ ...one, behind })) };
}
/** One of them in place of what the top of its page says: a wide one fills it, a poster stands there whole, and a logo takes the place of the name. */
export function picturedTop(top: Featured, { id, sort, name, art, whole }: Picture): Featured {
  const said = { ...top, id: `${top.id} ${id}`, note: name, story: undefined, trailer: undefined };
  return sort === 'scene' ? { ...said, cover: undefined, art: [whole, art, ...[top.art ?? []].flat()] } : sort === 'poster' ? { ...said, cover: { art: whole, as: 'comic' } } : { ...said, logo: whole };
}

/** A video of it. One with an `href` is somewhere else, and opens there. */
export type Video = { id: string; name: string; art: string[]; href?: string };
export type Clips = { all: Video[]; onpick: (id: string) => void; onlook?: (id: string) => void };
/** Those that others have of it, for a title the library has none for. */
export const videosIn = (items: GalleryAsset[]): Video[] => items.filter(({ kind }) => kind === 'video').map(({ id, label, image, url }) => ({ id, name: label, art: [image], href: url }));

/** Which picture of a title for everyone an admin can put one in place of: those that the pages of Coast show. */
export const slots = [{ slot: 'primary', label: 'Poster' }, { slot: 'backdrop', label: 'Backdrop' }, { slot: 'thumb', label: 'Thumbnail' }, { slot: 'logo', label: 'Logo' }] as const;
export type Slot = (typeof slots)[number]['slot'];
/** What can be done with one, for this person. */
export type Uses = {
  busy: boolean;
  avatar: (one: Picture) => void; background: (one: Picture) => void;
  /** For an admin: the title itself, and what it belongs to. */
  targets: GalleryTarget[]; put: (one: Picture, target: GalleryTarget, slot: Slot) => void;
};
