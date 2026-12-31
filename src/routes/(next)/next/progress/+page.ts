import { redirect } from '@sveltejs/kit';
import { movedTo } from '../../../../next/moved';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ url, parent }) => {
  const { user } = await parent(), to = movedTo(url, user?.username);
  if (to) redirect(307, to);
};
