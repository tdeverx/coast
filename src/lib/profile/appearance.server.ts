import { desc, sql } from 'drizzle-orm';
import { trackingState, works, type ProfileSettings } from '#lib/server/db/schema.js';
import type { ArtworkImages } from '#lib/artwork.js';

export function selectedBackground<T extends { backdrop?: string | null; artwork?: ArtworkImages }>(item: T | null, image?: string | null): T | null {
  return item && image ? { ...item, backdrop: image, artwork: { ...item.artwork, backdrop: image } } : item;
}

/** The picture picker and the full list respect the same pins and manual order. */
export function favouriteOrder(profile: ProfileSettings) {
  const ids = (items: string[] = []) => items.length
    ? sql`array[${sql.join(items.map(id => sql`${id}::uuid`), sql`, `)}]`
    : sql`array[]::uuid[]`;
  return [
    sql`case when ${trackingState.mediaId} = any(${ids(profile.pinnedFavourites)}) then 0 else 1 end`,
    sql`coalesce(array_position(${ids(profile.favouriteOrder)}, ${trackingState.mediaId}), 2147483647)`,
    desc(trackingState.updatedAt),
    trackingState.mediaId,
  ];
}

/** A favourite chosen for the top stays subject to both the section and the category. */
export function sharedPicture(owner: string, viewer: string | null, profile: ProfileSettings) {
  return sql`social_visible(${owner}, ${viewer}, 'details', ${works.category})
    and (${!profile.top} or social_visible(${owner}, ${viewer}, 'favourites', ${works.category}))`;
}
