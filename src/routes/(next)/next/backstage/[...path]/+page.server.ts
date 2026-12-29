import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/** Only for whoever runs the server. What it shows, it asks for itself, and those reads look again who is asking and what the owner left open. */
export const load = (({ locals, params }) => {
  // Someone who came in with a PIN says who they are first, and goes on to it from there.
  if (locals.user?.adminLocked) redirect(303, `/for-you?${new URLSearchParams({ backstage: params.path })}`);
  if (locals.user?.role !== 'admin' || locals.user.access?.libraryOnly) redirect(303, '/for-you');
}) satisfies PageServerLoad;
