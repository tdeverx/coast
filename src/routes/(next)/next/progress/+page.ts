import { redirect } from '@sveltejs/kit';
import { movedTo } from '../../../../next/moved';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ url, parent }) => {
  const { user, capabilities } = await parent(), to = movedTo(url, capabilities.social && !user?.access?.libraryOnly ? user?.username : undefined);
  if (to) redirect(307, to);
};
