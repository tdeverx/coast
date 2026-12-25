import { homeAccessScope, homeProfilePicker, listOwnHomeProfiles, type HomeSession } from '#lib/server/auth/home-profiles.server.js';
import type { SessionUser } from '#lib/server/auth/index.js';
import { getFeatureConfig } from '#lib/server/features.js';
import { AppError } from '#lib/server/security/errors.js';

/**
 * The signed-in person's own home, without asking Jellyfin for libraries. Only a verified owner session gets the
 * profiles it manages, as in the classic manager. The home this person belongs to is theirs to see from any session.
 */
export async function handleHomeProfiles(user: SessionUser, home: HomeSession | undefined) {
  if (!home || home.choosing) throw new AppError(403,'Open your profile to manage it.');
  const manages = !home.profileId && home.ownerVerified && user.id === home.ownerId
    && (await getFeatureConfig(user.id)).features.homeProfiles;
  const [profiles,scope,own] = await Promise.all([
    manages ? homeProfilePicker(user.id,true,home) : [], manages ? homeAccessScope(user.id) : null, listOwnHomeProfiles(user),
  ]);
  return { profiles, scope, own };
}
