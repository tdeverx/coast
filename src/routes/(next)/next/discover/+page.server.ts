import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/** What was to discover comes to For You. The address still leads somewhere. */
export const load: PageServerLoad = () => redirect(307, '/for-you');
