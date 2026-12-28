import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/** The genres are found in the search now, each with its own page. The address still leads somewhere. */
export const load: PageServerLoad = () => redirect(307, '/for-you');
