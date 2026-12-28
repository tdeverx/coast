import { homeAccessScope, homeProfilePicker, listOwnHomeProfiles, type HomeSession } from '#lib/server/auth/home-profiles.server.js';
import { acceptHandover, endHandover, offerHandover, previewHandover } from '#lib/server/auth/home-handover.server.js';
import { acceptInvitation, askedHome, endInvitation, invitedHome, inviteHome, lookAtInvitation } from '#lib/server/auth/home-invitations.server.js';
import { givesAccess } from '#lib/server/auth/people.server.js';
import { askerOf } from '#lib/server/auth/security.server.js';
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
  const [profiles,scope,own,gives,asked,invited] = await Promise.all([
    manages ? homeProfilePicker(user.id,true,home) : [], manages ? homeAccessScope(user.id) : null, listOwnHomeProfiles(user), givesAccess(user),
    manages ? askedHome(user.id) : [], home.profileId ? [] : invitedHome(user.id),
  ]);
  return { profiles, scope, own, gives, asked, invited };
}

/**
 * Handing a home over. Only from someone's own sign-in: on a device that is shared, whoever is there could be anyone in the home.
 * `GET` says what it does, before either of them says yes.
 */
export async function handleHandover(user: SessionUser, home: HomeSession | undefined, method: string, [id, what]: string[], read: () => Promise<unknown>) {
  if (!home || home.choosing || home.profileId) throw new AppError(403,'Sign in to your own account for this.');
  if (method === 'GET' && !what) return previewHandover(user,uuid(id));
  if (method !== 'POST') throw new AppError(404,'Action not found.');
  await read();
  const asker = askerOf({ user, home });
  if (what === 'offer') await offerHandover(asker,uuid(id));
  else if (what === 'accept') return { ...await acceptHandover(asker,uuid(id)), ...await handleHomeProfiles(user,home) };
  else if (what === 'end') await endHandover(user,uuid(id));
  else throw new AppError(404,'Action not found.');
  return handleHomeProfiles(user,home);
}

/** Asking a friend into a home, and their answer. Like handing one over, only from someone's own sign-in. */
export async function handleInvitation(user: SessionUser, home: HomeSession | undefined, method: string, [id, what]: string[], read: () => Promise<unknown>) {
  if (!home || home.choosing || home.profileId) throw new AppError(403,'Sign in to your own account for this.');
  if (method === 'GET' && id && !what) return lookAtInvitation(user,uuid(id));
  if (method !== 'POST') throw new AppError(404,'Action not found.');
  const body = await read();
  if (!id) {
    if (!home.ownerVerified || user.id !== home.ownerId) throw new AppError(403,'Sign in to your own account for this.');
    await inviteHome(user,(body as { friend?: unknown } | null)?.friend);
  } else if (what === 'accept') await acceptInvitation(askerOf({ user, home }),uuid(id),body);
  else if (what === 'end') await endInvitation(user,uuid(id));
  else throw new AppError(404,'Action not found.');
  return handleHomeProfiles(user,home);
}
