import { fail, redirect } from '@sveltejs/kit';
import { authArtwork } from '#lib/auth/artwork.server.js';
import { claimHomeProfile } from '#lib/server/auth/home-profiles.server.js';
import { SESSION_COOKIE, setSessionCookie } from '#lib/server/auth/cookies.js';
import { logout } from '#lib/server/auth/index.js';
import { AppError } from '#lib/server/security/errors.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => ({authArtwork:await authArtwork()});

export const actions = {
  default: async ({request,cookies,url}) => {
    try {
      const fields = await request.formData();
      const session=await claimHomeProfile(Object.fromEntries(fields));
      await logout(cookies.get(SESSION_COOKIE));
      setSessionCookie(cookies,session.token,session.expiresAt,url);
    } catch (cause) {
      if (cause instanceof AppError) return fail(cause.status,{error:cause.message});
      throw cause;
    }
    redirect(303,'/for-you');
  },
} satisfies Actions;
