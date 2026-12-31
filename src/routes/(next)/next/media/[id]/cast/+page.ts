import { redirect } from '@sveltejs/kit';
import { movedTo } from '../../../../../../next/moved';
import type { PageLoad } from './$types';

export const load: PageLoad = ({ url }) => { const to = movedTo(url); if (to) redirect(307, to); };
