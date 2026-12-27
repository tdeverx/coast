import {dev} from '$app/env';
import {error} from '@sveltejs/kit';
import {requireAdmin} from '#lib/server/auth/index.js';
export const load=({locals}:{locals:App.Locals})=>{if(!dev)error(404,'Not found');requireAdmin(locals.user);return {};};
