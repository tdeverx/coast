import { requireUser } from '#lib/server/auth/index.js';
import { loadSettingsData } from '#lib/settings/data.server.js';
import type { PageServerLoad } from './$types';

export const load = (({locals, params, depends, url}) => {
  depends('coast:settings'); depends('coast:providers');
  return loadSettingsData(requireUser(locals.user),params.section,url);
}) satisfies PageServerLoad;
