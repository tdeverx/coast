import { redirect } from '@sveltejs/kit';
import { INTERFACE_COOKIE, landing } from '#lib/interface.js';
import type { RequestHandler } from './$types';

/** The way back, for one page: it stays classic until it is loaded again. It loads nothing of the new interface, so it works while that is broken. */
export const GET: RequestHandler = async ({ cookies, url }) => {
  cookies.set(INTERFACE_COOKIE, 'once', { path: '/', httpOnly: false, sameSite: 'lax', secure: url.protocol === 'https:', maxAge: 60 });
  // The few things only the new interface has pages for stay within an admin's reach at /classic/basics.
  // From a page the new interface does not have yet, the way back leads to that page.
  redirect(303, landing(url.searchParams.get('to')));
};
