import * as v from 'valibot';
import { getSql } from '#lib/server/db/index.js';
import { notify } from '#lib/server/notifications/index.js';
import { AppError } from '#lib/server/security/errors.js';
import { askedAgo, askKey } from './ask';
import { profileFor } from './top.server';

const inputSchema = v.strictObject({ username: v.pipe(v.string(), v.minLength(1), v.maxLength(100)) });

/** Tells a friend who keeps their profile closed that someone would like to see it. They alone decide, and nobody hears it when they do nothing. */
export async function askProfile(viewer: string, raw: unknown) {
  const { username } = v.parse(inputSchema, raw);
  const { owner, home } = await profileFor(viewer, username);
  if (home) throw new AppError(404, 'Profile not found.');
  return getSql().begin(async db => {
    const [access] = await db<{ closed: boolean; asker: string }[]>`select not social_visible(${owner.id}::uuid, ${viewer}::uuid, 'details') as closed, asker.username as asker
      from friendships f join users asker on asker.id = ${viewer}::uuid
      where f.state = 'accepted' and f.user_a = least(${owner.id}::uuid, ${viewer}::uuid) and f.user_b = greatest(${owner.id}::uuid, ${viewer}::uuid)
        and coast_feature_enabled(${owner.id}::uuid, 'social') for update of f`;
    if (!access) throw new AppError(404, 'Profile not found.');
    if (!access.closed) throw new AppError(409, 'This profile is open.');
    const key = askKey(viewer);
    await db`delete from notifications where user_id = ${owner.id} and source_key = ${key} and created_at <= now() - ${askedAgo}::interval`;
    await notify({ userId: owner.id, kind: 'profile-ask', title: `${access.asker} would like to see your profile`, sourceKey: key,
      data: { actorId: viewer, destination: '/settings/privacy' } }, db);
    return { asked: true };
  });
}
