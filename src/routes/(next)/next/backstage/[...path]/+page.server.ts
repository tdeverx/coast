import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/** Only for whoever runs the server. What it shows, it asks for itself, and those reads look again who is asking. */
export const load = (({ locals }) => {
  if (locals.user?.role !== 'admin' || locals.user.access?.libraryOnly) redirect(303, '/for-you');
  // An admin for whom the owner closed every area has nothing here.
  const { areas } = locals.user;
  if (!locals.user.owner && areas && (['people', 'services', 'server'] as const).every((area) => areas[area] === 'hidden')) redirect(303, '/for-you');
}) satisfies PageServerLoad;
