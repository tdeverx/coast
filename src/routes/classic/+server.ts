import { redirect } from '@sveltejs/kit';
import { ARRIVAL_COOKIE, INTERFACE_COOKIE, landing } from '#lib/interface.js';
import { updateUserSettings } from '#lib/server/auth/index.js';
import { forgetGates } from '#lib/server/auth/gate.server.js';
import type { RequestHandler } from './$types';

/** The way back. It loads nothing of the new interface, so it works while that is broken. */
export const GET: RequestHandler = async ({ locals, cookies, url }) => {
  // Without the grant the choice is already off, and saving it is refused.
  if (locals.user) await updateUserSettings(locals.user, { features: { newInterface: false } }).catch(() => undefined);
  // This address changes the account's choice although it only reads, so the next request must not be told the old one.
  forgetGates();
  for (const name of [INTERFACE_COOKIE, ARRIVAL_COOKIE]) cookies.delete(name, { path: '/', httpOnly: false, sameSite: 'lax', secure: false });
  // The few things only the new interface has pages for stay within an admin's reach at /classic/basics.
  // From a page the new interface does not have yet, the way back leads to that page.
  redirect(303, landing(url.searchParams.get('to')));
};
