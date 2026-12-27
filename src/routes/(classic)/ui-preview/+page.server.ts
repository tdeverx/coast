import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, url }) => {
  await parent();
  redirect(303, '/settings/ui-reference' + url.search);
};
