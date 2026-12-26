import { redirect } from '@sveltejs/kit';
import { INTERFACE_COOKIE } from '#lib/interface.js';
import { updateUserSettings } from '#lib/server/auth/index.js';
import type { RequestHandler } from './$types';

/** The way back. It loads nothing of the new interface, so it works while that is broken. */
export const GET: RequestHandler = async ({ locals, cookies }) => {
  // Without the grant the choice is already off, and saving it is refused.
  if (locals.user) await updateUserSettings(locals.user, { features: { newInterface: false } }).catch(() => undefined);
  cookies.delete(INTERFACE_COOKIE, { path: '/', httpOnly: false, sameSite: 'lax', secure: false });
  // The few things only the new interface has pages for stay within an admin's reach at /classic/basics.
  redirect(303, '/');
};
