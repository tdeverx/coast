import { workCardsById } from '#lib/collection/query.server.js';
import { AppError } from '#lib/server/security/errors.js';
import { activityTypeEvents } from '#lib/social/model.js';
import { activityFeed } from '#lib/social/queries.server.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import { inSight } from './home.server';
import { profileFor } from './top.server';

/** The title of a card, which for an album or a game is not always the card's own id. */
const titleOf = (item: ShelfItem) => ('workId' in item ? item.workId : undefined) ?? item.id;

/** The last things someone did, for the row on their page. Your own never needs Social. */
export async function profileLately(viewer: string, username: string): Promise<{ items: ShelfItem[] }> {
  const { owner, home } = await profileFor(viewer, username);
  if (!home) return { items: (await activityFeed(viewer, { profileId: owner.id })).items };
  const { parts } = home;
  if (!parts) throw new AppError(404, 'This profile is outside its hours.');
  const closed = new Set([...parts.ratings ? [] : activityTypeEvents.ratings, ...parts.later ? [] : [...activityTypeEvents.saved, ...activityTypeEvents.favourites]]);
  const did = (await activityFeed(owner.id, { profileId: owner.id })).items.filter(({ captionActivity }) => captionActivity && !closed.has(captionActivity.kind));
  // An episode also names its show, so whoever looks has to be able to see both.
  const seen = new Set(await inSight(viewer, home, [...new Set(did.flatMap(item => [titleOf(item), item.captionActivity!.rootId!]))]));
  const shown = did.filter(item => seen.has(titleOf(item)) && seen.has(item.captionActivity!.rootId!));
  const cards = await workCardsById(viewer, viewer, [...new Set(shown.map(titleOf))]);
  return {
    items: shown.flatMap((item): ShelfItem[] => {
      const card = cards.get(titleOf(item)), { entryId, captionTitle, captionTitleHref, captionSubtitle, captionActivity, captionActor } = item;
      return card ? [{ ...card, entryId, captionTitle, captionTitleHref, captionSubtitle,
        captionActivity: { ...captionActivity!, myReaction: null }, captionActor: captionActor && { ...captionActor, username: home.name } }] : [];
    }),
  };
}
