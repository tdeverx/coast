import { redirect } from '@sveltejs/kit';
import { movedTo } from '../../../../next/moved';
import type { PageLoad } from './$types';

/** The month is gone, and what it had is on Upcoming. */
export const load: PageLoad = ({ url }) => { const to = movedTo(url); if (to) redirect(307, to); };
