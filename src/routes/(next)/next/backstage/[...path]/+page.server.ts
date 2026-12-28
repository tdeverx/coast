import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/** Only for whoever runs the server. What it shows, it asks for itself, and those reads look again who is asking and what the owner left open. */
export const load = (({ locals }) => {
  if (locals.user?.role !== 'admin' || locals.user.access?.libraryOnly) redirect(303, '/for-you');
}) satisfies PageServerLoad;
