import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { workCardsById } from '#lib/collection/query.server.js';
import { getDb } from '#lib/server/db/index.js';
import { withReadCancellation } from '#lib/server/db/read-cancellation.js';
import { ratings, trackingState, works } from '#lib/server/db/schema.js';
import { enabledCategories } from '#lib/server/experimental.js';
import { getFeatureConfig, requireFeature } from '#lib/server/features.js';
import { PAGE_SIZE } from '#lib/server/queries/pagination.js';
import { profileUser } from '#lib/server/queries/profile-user.js';
import { AppError } from '#lib/server/security/errors.js';
import { favouriteOrder, selectedBackground, sharedPicture } from './appearance.server';
import { askKey, askedAgo } from './ask';
import { homePage, inSight, type HomePage } from './home.server';
import { firstLook, shared, type ProfileTop, type Shares } from './top';

/** Everyone has a page of their own. Anybody else's takes Social, or living in the same home as a managed profile. */
export async function profileFor(viewer: string, username: string) {
  const home = await homePage(viewer, username);
  if (home) return { config: await getFeatureConfig(viewer), owner: home.owner, home };
  const [me] = await getDb().execute<{ mine: boolean }>(sql`select lower(username) = lower(${username}) as mine from users where id = ${viewer}`);
  const config = me?.mine ? await getFeatureConfig(viewer) : await requireFeature(viewer, 'social');
  if (config.homeOwnerId) throw new AppError(404, 'Profile not found.');
  const owner = await profileUser(username, viewer);
  if (!me?.mine && !(await getFeatureConfig(owner.id)).features.social) throw new AppError(404, 'Profile not found.');
  return { config, owner, home: undefined };
}

/**
 * Whose eyes a profile is read with. The owner can look at it as a friend does: what is shared is then decided for the friend who sees the most kinds of media,
 * while everything on the cards stays the owner's. So nothing about that friend is ever in the answer.
 * The page of a managed profile is always read with its own eyes, and `inSight` then leaves out what whoever looks may not see.
 */
export async function eyesOf(viewer: string, ownerId: string, asFriend: boolean, home?: HomePage) {
  if (home && !asFriend) return ownerId;
  if (!asFriend) return viewer;
  if (viewer !== ownerId) throw new AppError(404, 'Profile not found.');
  const [friend] = await getDb().execute<{ id: string }>(sql`
    select u.id from friendships f join users u on u.id = case when f.user_a = ${viewer} then f.user_b else f.user_a end
    where f.state = 'accepted' and ${viewer}::uuid in (f.user_a, f.user_b) and not u.disabled and coast_feature_enabled(u.id, 'social')
    order by (select count(*) from unnest(array['screen','music','game','book','comic']) c where coast_category_enabled(u.id, c)) desc, u.id limit 1`);
  if (!friend) throw new AppError(404, 'Add a friend first.');
  return friend.id;
}

/** Keep one fixed picture. Changing activity never chooses a different title for this page. */
export function profileTop(viewer: string, username: string, signal?: AbortSignal, asFriend = false): Promise<ProfileTop> {
  return withReadCancellation(signal, async (): Promise<ProfileTop> => {
    const { config, owner, home } = await profileFor(viewer, username);
    if (home && !home.parts) return { username: owner.username, closed: true, resting: home.name };
    const eyes = await eyesOf(viewer, owner.id, asFriend, home);
    /** Who stands before it: the friendship and what is on right now are theirs. */
    const looks = asFriend ? eyes : viewer;
    const mine = owner.id === looks;
    const profile = owner.settings.profile ?? {};
    const look = profile.top ?? firstLook;
    const db = getDb();
    const [access] = await db.execute<{
      visible: boolean; asked: boolean; friend: boolean; since: Date | null; friends: number | null; now: boolean;
    }>(sql`
      select social_visible(u.id, ${eyes}, 'details') as visible, f.id is not null as friend,
        exists (select from notifications n where n.user_id = u.id and n.source_key = ${askKey(looks)} and n.created_at > now() - ${askedAgo}::interval) as asked,
        case when ${mine} then u.created_at else f.updated_at end as since,
        case when ${mine && look.friends && (home ? home.parts!.friends : config.features.social)} then (
          select count(*)::int from friendships p
          where p.state = 'accepted' and u.id in (p.user_a, p.user_b)
            and case when ${!!home} then coast_home_friends(u.id, case when u.id = p.user_a then p.user_b else p.user_a end)
              else coast_feature_enabled(u.id, 'social') and coast_feature_enabled(case when u.id = p.user_a then p.user_b else p.user_a end, 'social') end
        ) end as friends,
        f.id is not null and social_visible(u.id, ${looks}, 'presence') as now
      from users u left join friendships f on f.state = 'accepted'
        and f.user_a = least(u.id, ${looks}::uuid) and f.user_b = greatest(u.id, ${looks}::uuid)
      where u.id = ${owner.id} and (${mine || !!home} or coast_feature_enabled(u.id, 'social'))`);
    if (!access || !access.visible && !access.friend) throw new AppError(404, 'Profile not found.');
    const since = look.since && access.since ? new Date(access.since).toISOString() : undefined;
    if (!access.visible) return { username: owner.username, closed: true, since, asked: !asFriend && access.asked || undefined };

    // A hidden favourite cannot come back through a colour, the poster wall or a fixed picture.
    const category = enabledCategories(sql`${works.category}`, config);
    const fixed = profile.backgroundMode !== 'activity' && profile.backgroundMediaId;
    const later = !home || home.parts!.later;
    const [chosen, pins] = await Promise.all([
      fixed && later ? db.select({ id: works.id }).from(works)
        .where(and(eq(works.id, fixed), category, sharedPicture(owner.id, eyes, profile))) : [],
      db.select({ id: works.id }).from(trackingState).innerJoin(works, eq(works.id, trackingState.mediaId))
        .where(and(eq(trackingState.userId, owner.id), eq(trackingState.favourite, true), category, sql`${later}`,
          sql`${works.category} in (select c from unnest(array['screen','music','game','book','comic']) c
            where social_visible(${owner.id}, ${eyes}, 'favourites', c)
              and social_visible(${owner.id}, ${eyes}, 'details', c))`))
        .orderBy(...favouriteOrder(profile)).limit(PAGE_SIZE),
    ]);
    // Nothing chosen and nothing marked: what they gave the most stars, the first of those they gave. It stays that until something gets more.
    const loved = fixed || pins.length || home && !home.parts!.ratings ? [] : await db.select({ id: works.id }).from(ratings).innerJoin(works, eq(works.id, ratings.mediaId))
      .where(and(eq(ratings.userId, owner.id), inArray(works.kind, ['movie', 'show']), category,
        sql`social_visible(${owner.id}, ${eyes}, 'ratings', 'screen') and social_visible(${owner.id}, ${eyes}, 'details', 'screen')`))
      .orderBy(desc(ratings.value), asc(ratings.updatedAt), asc(works.id)).limit(1);
    const ids = [...new Set([...chosen, ...pins, ...loved].map(row => row.id))];
    const cards = await workCardsById(viewer, viewer, await inSight(viewer, home, ids));
    const favourites = pins.flatMap(({ id }) => cards.get(id) ?? []);
    const picture = chosen[0] ? selectedBackground(cards.get(chosen[0].id) ?? null, profile.backgroundImage)
      : fixed ? undefined : favourites[0] ?? (loved[0] && cards.get(loved[0].id));
    const shares = asFriend ? await sharedWith(owner.id, eyes) : undefined;
    return {
      username: owner.username, id: owner.id, mine, closed: false,
      name: home?.name ?? (profile.displayName || owner.username), avatar: profile.avatar ?? null, story: profile.bio ?? '',
      as: look.as, picture: picture ?? undefined, since, friends: access.friends ?? undefined,
      now: look.now && access.now, friend: access.friend, home: home && true, canCompare: owner.canCompareTaste,
      favourites, edit: mine ? look : undefined, shares,
    };
  });
}

async function sharedWith(owner: string, eyes: string): Promise<Shares> {
  const rows = await getDb().execute<{ part: typeof shared[number]; category: string; seen: boolean }>(sql`
    select s as part, c as category, social_visible(${owner}, ${eyes}, s, c) and social_visible(${owner}, ${eyes}, 'details', c) as seen from unnest(array[${sql.join(shared.map(one => sql`${one}::text`), sql`, `)}]) s
    cross join unnest(array['screen','music','game','book','comic']) c
    where coast_category_enabled(${owner}, c)`);
  const of = (part: typeof shared[number]) => rows.filter(row => row.part === part && row.seen).map(row => row.category);
  return { activity: of('activity'), progress: of('progress'), ratings: of('ratings'), insights: of('insights'), whole: rows.every(row => row.part !== 'progress' || row.seen) };
}
