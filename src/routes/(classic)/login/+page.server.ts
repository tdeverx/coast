import { authArtwork } from '#lib/auth/artwork.server.js';
import type { PageServerLoad, Actions } from './$types';
import { fail, redirect } from '@sveltejs/kit';
import { login } from '#lib/server/auth/index.js';
import { beginHomePicker, opensHomePicker } from '#lib/server/auth/home-profiles.server.js';
import { getFeatureConfig } from '#lib/server/features.js';
import { onboardingPending } from '#lib/server/auth/onboarding.js';
import { AppError } from '#lib/server/security/errors.js';
import { setSessionCookie } from '#lib/server/auth/cookies.js';
export const load: PageServerLoad = async ({locals}) => {
  if (locals.user) redirect(303,'/for-you');
  return {authArtwork:await authArtwork()};
};
export const actions = {
 default: async ({request,cookies,url,getClientAddress})=>{
  const form=await request.formData();let session;
  try{session=await login({username:form.get('username'),password:form.get('password')},getClientAddress());}
  catch(cause){return fail(cause instanceof AppError?cause.status:400,{error:cause instanceof AppError?cause.message:'Check your username and password.'});}
  setSessionCookie(cookies,session.token,session.expiresAt,url);
  const next=new URL(url.searchParams.get('next')||'/for-you',url);
  if ((await getFeatureConfig(session.user.id)).features.homeProfiles && !await onboardingPending(session.user.id) &&
    await opensHomePicker(session.user.id)) {
    const selecting = await beginHomePicker(session.user.id,session.token).then(() => true).catch(cause => {
      if (cause instanceof AppError && cause.status === 403) return false;
      throw cause;
    });
    if (selecting) {
      const target=next.origin===url.origin ? next.pathname+next.search : '/for-you';
      redirect(303,`/home-profiles?next=${encodeURIComponent(target)}`);
    }
  }
  redirect(303,next.origin===url.origin?next.pathname+next.search:'/for-you');
 }
} satisfies Actions;
