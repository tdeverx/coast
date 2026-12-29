import { and, eq, sql } from 'drizzle-orm';
import { workCardsById } from '#lib/collection/query.server.js';
import { getDb } from '#lib/server/db/index.js';
import { withReadCancellation } from '#lib/server/db/read-cancellation.js';
import { trackingState, works } from '#lib/server/db/schema.js';
import { enabledCategories } from '#lib/server/experimental.js';
import { requireFeature } from '#lib/server/features.js';
import { PAGE_SIZE } from '#lib/server/queries/pagination.js';
import { profileUser } from '#lib/server/queries/profile-user.js';
import { AppError } from '#lib/server/security/errors.js';
import { favouriteOrder, selectedBackground, sharedPicture } from './appearance.server';
import { firstLook, type ProfileTop } from './top';

/** Both reads resolve the owner in the signed-in account's Social scope. */
export async function profileFor(viewer: string, username: string) {
  const config = await requireFeature(viewer, 'social');
  if (config.homeOwnerId) throw new AppError(404, 'Profile not found.');
  const owner = await profileUser(username, viewer);
  return { config, owner };
}

/** Keep one fixed picture. Changing activity never chooses a different title for this page. */
export function profileTop(viewer: string, username: string, signal?: AbortSignal): Promise<ProfileTop> {
  return withReadCancellation(signal, async (): Promise<ProfileTop> => {
    const { config, owner } = await profileFor(viewer, username);
    const mine = owner.id === viewer;
    const profile = owner.settings.profile ?? {};
    const look = profile.top ?? firstLook;
    const db = getDb();
    const [access] = await db.execute<{
      visible: boolean; friend: boolean; since: Date | null; friends: number | null; now: boolean;
    }>(sql`
      select social_visible(u.id, ${viewer}, 'details') as visible, f.id is not null as friend,
        case when ${mine} then u.created_at else f.updated_at end as since,
        case when ${mine && look.friends} then (
          select count(*)::int from friendships p
          where p.state = 'accepted' and u.id in (p.user_a, p.user_b)
            and coast_feature_enabled(case when u.id = p.user_a then p.user_b else p.user_a end, 'social')
        ) end as friends,
        f.id is not null and social_visible(u.id, ${viewer}, 'presence') as now
      from users u left join friendships f on f.state = 'accepted'
        and f.user_a = least(u.id, ${viewer}::uuid) and f.user_b = greatest(u.id, ${viewer}::uuid)
      where u.id = ${owner.id} and coast_feature_enabled(u.id, 'social')`);
    if (!access || !access.visible && !access.friend) throw new AppError(404, 'Profile not found.');
    const since = look.since && access.since ? new Date(access.since).toISOString() : undefined;
    if (!access.visible) return { username: owner.username, closed: true, since };

    // A hidden favourite cannot come back through a colour, the poster wall or a fixed picture.
    const category = enabledCategories(sql`${works.category}`, config);
    const fixed = profile.backgroundMode !== 'activity' && profile.backgroundMediaId;
    const [chosen, pins] = await Promise.all([
      fixed ? db.select({ id: works.id }).from(works)
        .where(and(eq(works.id, fixed), category, sharedPicture(owner.id, viewer, profile))) : [],
      db.select({ id: works.id }).from(trackingState).innerJoin(works, eq(works.id, trackingState.mediaId))
        .where(and(eq(trackingState.userId, owner.id), eq(trackingState.favourite, true), category,
          sql`${works.category} in (select c from unnest(array['screen','music','game','book','comic']) c
            where social_visible(${owner.id}, ${viewer}, 'favourites', c)
              and social_visible(${owner.id}, ${viewer}, 'details', c))`))
        .orderBy(...favouriteOrder(profile)).limit(PAGE_SIZE),
    ]);
    const ids = [...new Set([...chosen, ...pins].map(row => row.id))];
    const cards = await workCardsById(viewer, viewer, ids);
    const favourites = pins.flatMap(({ id }) => cards.get(id) ?? []);
    const picture = chosen[0] ? selectedBackground(cards.get(chosen[0].id) ?? null, profile.backgroundImage)
      : fixed ? undefined : favourites[0];
    return {
      username: owner.username, id: owner.id, mine, closed: false,
      name: profile.displayName || owner.username, avatar: profile.avatar ?? null, story: profile.bio ?? '',
      as: look.as, picture: picture ?? undefined, since, friends: access.friends ?? undefined,
      now: look.now && access.now, friend: access.friend, canCompare: owner.canCompareTaste,
      favourites, edit: mine ? look : undefined,
    };
  });
}
