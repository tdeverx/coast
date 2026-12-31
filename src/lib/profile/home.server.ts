// The page of a managed profile. It is read as the profile itself sees it, so its age limit, its tags and its switches hold for whoever looks.
import { sql } from 'drizzle-orm';
import type { HomeParts } from '#lib/features.js';
import { getDb, getSql } from '#lib/server/db/index.js';
import type { UserSettings } from '#lib/server/db/schema.js';
import { homeLimit } from '#lib/server/auth/home-limits.server.js';
import { getFeatureConfig } from '#lib/server/features.js';

export type HomePage = {
  owner: { id: string; username: string; settings: UserSettings; canCompareTaste: false };
  /** What it is called at home. */
  name: string;
  /** What its home lets it use. Nothing while it is outside the hours its home gave it: until then Coast can't tell what it may see. */
  parts?: HomeParts;
};

/**
 * The managed profile of that name, for those who may open its page: itself, the owner of its home, and its friends at home while its home lets it have those.
 * For everyone else there is none, which the caller answers like any name that isn't there.
 */
export async function homePage(viewer: string, username: string): Promise<HomePage | undefined> {
  const [row] = await getSql()<{ id: string; username: string; settings: UserSettings; name: string; ownerId: string; open: boolean; suspended: boolean }[]>`
    select m.id, m.username, m.settings, p.owner_id as "ownerId", p.admin_suspended as suspended, coast_managed_schedule_open(p.policy) as open,
      coalesce(nullif(m.settings->>'homeNickname',''), nullif(m.settings#>>'{profile,displayName}',''), m.username) as name
    from home_profiles p join users m on m.id = p.member_id and m.password_hash is null and not m.disabled
    where lower(m.username) = lower(${username}) and (${viewer}::uuid in (m.id, p.owner_id)
      or coast_home_friends(m.id, ${viewer}::uuid) and exists (select 1 from friendships f where f.state = 'accepted'
        and f.user_a = least(m.id, ${viewer}::uuid) and f.user_b = greatest(m.id, ${viewer}::uuid)) and social_visible(m.id, ${viewer}, 'details'))`;
  if (!row || row.suspended) return;
  const { homeParts: parts } = await getFeatureConfig(row.id);
  if (!parts) {
    const { features } = await getFeatureConfig(row.ownerId);
    if (row.open || !features.homeProfiles || !features.newInterface) return;
  }
  return { owner: { id: row.id, username: row.username, settings: row.settings, canCompareTaste: false }, name: row.name, parts };
}

/** As `visibleTitles`, but with the library of a profile put together once: a page has far more titles than anything that asks for a few. */
async function among(who: string, ids: string[]) {
  const limit = ids.length ? await homeLimit(who, sql`asked.id`) : undefined;
  if (!limit) return ids;
  const seen = new Set(Array.from(await getDb().execute<{ id: string }>(sql`select asked.id from unnest(${`{${ids.join(',')}}`}::uuid[]) asked(id) where ${limit}`), ({ id }) => id));
  return ids.filter(id => seen.has(id));
}
/** Those of these titles that may stand on the page: the profile may see them, and so may whoever looks. Nothing to leave out on the page of an account. */
export async function inSight(viewer: string, home: HomePage | undefined, ids: string[]) {
  if (!home) return ids;
  const seen = await among(home.owner.id, ids);
  return viewer === home.owner.id ? seen : among(viewer, seen);
}
