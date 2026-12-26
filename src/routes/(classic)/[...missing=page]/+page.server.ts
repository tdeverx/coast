import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/** An address with no page still gets the classic shell round its error. */
export const load = (() => error(404, 'Not found')) satisfies PageServerLoad;
