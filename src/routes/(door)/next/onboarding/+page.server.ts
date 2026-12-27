import { arriving } from '#lib/server/auth/arrival.server.js';
import type { PageServerLoad } from './$types';

export const load = (async (event) => ({ door: await arriving(event, 'onboarding') })) satisfies PageServerLoad;
