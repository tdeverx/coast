import { homeAccessScope, homeProfilePicker, listOwnHomeProfiles, type HomeSession } from '#lib/server/auth/home-profiles.server.js';
import { requireArea, type SessionUser } from '#lib/server/auth/index.js';
import { getFeatureConfig } from '#lib/server/features.js';
import { AppError } from '#lib/server/security/errors.js';
import { uuid } from './context.server';

/**
 * The signed-in person's own home, without asking Jellyfin for libraries. Only a verified owner session gets the
 * profiles it manages, as in the classic manager. The home this person belongs to is theirs to see from any session.
 * With `whose`, an admin looks at someone else's home, and gets only the profiles without an account of their own.
 */
export async function handleHomeProfiles(user: SessionUser, home: HomeSession | undefined, whose: string | null = null) {
  if (!home || home.choosing) throw new AppError(403,'Open your profile to manage it.');
  const verified = !home.profileId && home.ownerVerified && user.id === home.ownerId;
  if (whose !== null) {
    await requireArea(user,'people','view');
    if (!verified) throw new AppError(403,'Open your own profile to look at this home.');
    const owner = uuid(whose), [profiles,scope] = await Promise.all([homeProfilePicker(owner,true,home),homeAccessScope(owner)]);
    return { profiles:profiles.filter(({ access }) => !!access), scope, own:[] };
  }
  const manages = verified && (await getFeatureConfig(user.id)).features.homeProfiles;
  const [profiles,scope,own] = await Promise.all([
    manages ? homeProfilePicker(user.id,true,home) : [], manages ? homeAccessScope(user.id) : null, listOwnHomeProfiles(user),
  ]);
  return { profiles, scope, own };
}
