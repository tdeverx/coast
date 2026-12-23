import { error, fail } from '@sveltejs/kit';
import {
  forgetOwnHomeDevices, listOwnHomeProfiles, rememberOnDevice, saveOwnHomeProfile,
  cancelHomePromotion, changeManagedHomeSuspension, chooseHomeProfile, homeAccessScope, homeProfilePicker, listHomeLibraries, linkHomeMember,
  offerHomePromotion, revokeManagedHomeSessions, saveHomeProfile, syncManagedHomeProfile, unlinkHomeMember, verifyHomeMember,
} from '#lib/server/auth/home-profiles.server.js';
import { SESSION_COOKIE, setSessionCookie } from '#lib/server/auth/cookies.js';
import { primaryProfile } from '#lib/auth/home-profile.js';
import { authArtwork } from '#lib/auth/artwork.server.js';
import { requireAdmin } from '#lib/server/auth/index.js';
import { getFeatureConfig } from '#lib/server/features.js';
import { AppError } from '#lib/server/security/errors.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url, depends }) => {
  depends('coast:home-profiles');
  const home = locals.home;
  if (!home || !locals.user) error(401, 'Sign in to manage profiles.');
  try {
    const adminOwner = url.searchParams.get('owner') ?? undefined;
    const mayManage = !home.choosing && !home.profileId;
    if (adminOwner) {
      requireAdmin(locals.user);
      if (!mayManage || !/^[0-9a-f-]{36}$/i.test(adminOwner)) error(403,'Choose an account from Users.');
    }
    // A linked account manages itself without having Home profiles on its own account.
    const ownOnly = mayManage && !adminOwner && url.searchParams.get('manage') === '1' && locals.linkedHomes === true &&
      !(await getFeatureConfig(locals.user.id)).features.homeProfiles;
    if (ownOnly) return { profiles:[],artwork:await authArtwork(),mayManage,ownOnly,ownerPasswordRequired:false,next:null };
    const [profiles,artwork] = await Promise.all([homeProfilePicker(adminOwner ?? home.ownerId,mayManage,home),authArtwork()]);
    return { profiles:adminOwner ? profiles.filter(profile=>!!profile.access) : profiles,artwork,mayManage,adminOwner,ownOnly,ownerPasswordRequired:!home.ownerVerified,
      next:url.searchParams.get('next') };
  } catch (cause) {
    if (cause instanceof AppError) error(cause.status, cause.message);
    throw cause;
  }
};

export const actions = {
  command: async ({ locals, request, cookies, url, getClientAddress }) => {
    const home = locals.home, user = locals.user, token = cookies.get(SESSION_COOKIE);
    if (!home || !user || !token) return fail(401, { error:'Sign in to manage profiles.' });
    try {
      const fields = await request.formData(), command = fields.get('command');
      const adminOwner = fields.get('adminOwner');
      if (adminOwner !== null && (typeof adminOwner!=='string' || !/^[0-9a-f-]{36}$/i.test(adminOwner)))
        return fail(400,{error:'Choose an account from Users.'});
      if (adminOwner) {
        requireAdmin(user);
        if (home.choosing || home.profileId || !['libraries','save','syncJellyfin','revokeSessions'].includes(String(command)))
          return fail(403,{error:'Choose a managed profile to edit.'});
      }
      const ownerId = adminOwner || home.ownerId;
      const managedProfiles = async () => (await homeProfilePicker(ownerId,true,home)).filter(profile=>!adminOwner || !!profile.access);
      if (command === 'choose') {
        const session = await chooseHomeProfile(home,token,fields.get('id'),fields.get('pin'),
          String(fields.get('password') ?? ''));
        setSessionCookie(cookies,session.token,session.expiresAt,url);
        const next = new URL(String(fields.get('next') || '/for-you'),url);
        return { destination:session.managed ? '/library' : next.origin===url.origin && !next.pathname.startsWith('/home-profiles')
          ? next.pathname+next.search : '/for-you' };
      }
      if (home.choosing && ['own','saveOwn','leave','forgetDevices'].includes(String(command)))
        return fail(403,{error:'Open your profile to manage it.'});
      if (command === 'own') return {own:await listOwnHomeProfiles(user,home)};
      if (command === 'saveOwn') {
        const input = JSON.parse(String(fields.get('profile')));
        await saveOwnHomeProfile(user,input);
        if (home.profileId && typeof input.remembered === 'boolean') await rememberOnDevice(user,home,input.remembered);
        return {own:await listOwnHomeProfiles(user,home)};
      }
      if (command === 'forgetDevices') {
        await forgetOwnHomeDevices(user,fields.get('id'));
        return {own:await listOwnHomeProfiles(user,home)};
      }
      if (command === 'leave') {
        if (home.profileId && fields.get('id') !== home.profileId) return fail(403,{error:'Open that profile to leave its home.'});
        await unlinkHomeMember(user,fields.get('id'),true,home.profileId ? home.sessionId : undefined);
        return home.profileId ? {destination:'/home-profiles'} : {own:await listOwnHomeProfiles(user,home)};
      }
      if (home.choosing || home.profileId || user.id !== home.ownerId || !home.ownerVerified)
        return fail(403,{ error:'Open the owner profile to manage this home.' });
      if (command === 'libraries') {
        const profiles = await managedProfiles();
        const [libraries,scope,own] = await Promise.all([listHomeLibraries(ownerId),homeAccessScope(ownerId),
          adminOwner ? [] : listOwnHomeProfiles(user,home)]);
        return {profiles,libraries,scope,own,libraryRecovery:user.role==='admin'
          ? 'In Settings → Maintenance, run Jellyfin’s Shared library task, then reopen profiles. The server API key and your connected Jellyfin account must both be valid.'
          : 'Ask a Coast administrator to verify the server API key and run Jellyfin’s Shared library task in Maintenance, then reopen profiles. Keep your own Jellyfin account connected.'};
      }
      if (command === 'save') {
        const input = JSON.parse(String(fields.get('profile')));
        const previous = input?.id && typeof input.id==='string' ? (await managedProfiles()).find(profile=>profile.id===input.id) : undefined;
        const profile = await saveHomeProfile(user,input,adminOwner ?? undefined);
        if (profile.id === primaryProfile && typeof input.remembered === 'boolean') await rememberOnDevice(user,home,input.remembered);
        let warning: string | undefined;
        if (previous?.access && input.access) {
          try {
            if (previous.access.suspended!==input.access.suspended)
              await changeManagedHomeSuspension(user,profile.id,!!input.access.suspended,adminOwner ?? undefined);
            else if (!input.access.suspended && previous.jellyfinStatus==='complete' &&
              (input.libraries !== undefined || previous.hideUnrated!==input.hideUnrated ||
                JSON.stringify(previous.access.jellyfin)!==JSON.stringify(input.access.jellyfin) ||
                JSON.stringify(previous.access.jellyfinConfiguration??{})!==JSON.stringify(input.access.jellyfinConfiguration??{}) ||
                previous.access.jellyfinTimeZone!==input.access.jellyfinTimeZone))
              await syncManagedHomeProfile(user,profile.id,adminOwner ?? undefined);
          } catch (cause) {
            if (!(cause instanceof AppError)) throw cause;
            warning = 'Coast access was saved. ' + cause.message;
          }
        }
        return {profile,warning,profiles:await managedProfiles()};
      }
      if (command === 'syncJellyfin' || command === 'revokeSessions') {
        if (command === 'syncJellyfin') await syncManagedHomeProfile(user,fields.get('id'),adminOwner ?? undefined);
        else await revokeManagedHomeSessions(user,fields.get('id'),adminOwner ?? undefined);
        return {profiles:await managedProfiles()};
      }
      if (command === 'verify') return { member:await verifyHomeMember(user,home.sessionId,{
        username:fields.get('username'),password:fields.get('password'),
      },getClientAddress()) };
      if (command === 'link') await linkHomeMember(user,home.sessionId,{proof:fields.get('proof'),pin:fields.get('pin') ?? undefined});
      else if (command === 'unlink') await unlinkHomeMember(user,fields.get('id'));
      else if (command === 'cancelPromotion') await cancelHomePromotion(user,fields.get('id'));
      else if (command === 'promote') {
        const code = await offerHomePromotion(user,fields.get('id'));
        return { claim:new URL('/home-profiles/claim#'+code,url).href,profiles:await managedProfiles() };
      } else return fail(400,{error:'Choose a valid profile action.'});
      return { profiles:await managedProfiles() };
    } catch (cause) {
      if (cause instanceof AppError) return fail(cause.status, { error:cause.message });
      if (cause instanceof SyntaxError) return fail(400,{ error:'Check the profile details.' });
      throw cause;
    }
  },
} satisfies Actions;
