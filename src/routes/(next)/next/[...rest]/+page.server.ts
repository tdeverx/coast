import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/** Every address the new interface has no page for yet. */
export const load = (({ params }) => {
  if (!params.rest) redirect(303, '/for-you');
}) satisfies PageServerLoad;
