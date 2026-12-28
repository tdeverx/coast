import { redirect } from '@sveltejs/kit';
import { planningData } from '#lib/planning/service.server.js';
import { requireUser } from '#lib/server/auth/index.js';
import type { PageServerLoad } from './$types';
export const load:PageServerLoad=async({locals,url,depends})=>{if(['releases','calendar'].includes(url.searchParams.get('view')??'')){const target=new URLSearchParams(url.searchParams);target.delete('view');target.set('section','upcoming');redirect(303,`/for-you?${target}`);}depends('coast:planning','coast:tracking');return planningData(requireUser(locals.user).id,url);};
