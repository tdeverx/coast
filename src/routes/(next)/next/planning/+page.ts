import { redirect } from '@sveltejs/kit';
import { movedTo } from '../../../../next/places';
import type { PageLoad } from './$types';

/** The calendar is gone, and what it had is on Upcoming. */
export const load: PageLoad = ({ url }) => { const to = movedTo(url); if (to) redirect(307, to); };
