import {resolveAction,actionUrl} from '#lib/actions.js';
import {getFeatureConfig} from '#lib/server/features.js';
import type { PageServerLoad } from './$types';
import { homeData } from '#lib/server/queries/home.js';
import { isMainPageRequest, streamMainPage } from '#lib/server/queries/main-page-request.js';
import {activityFiltersSchema} from '#lib/social/model.js';
import * as v from 'valibot';
import {error} from '@sveltejs/kit';
export const load = (async (event) => {
  const { locals, depends } = event;
  depends('coast:tracking', 'coast:social');
  const config=await getFeatureConfig(locals.user!.id);
  const url=actionUrl(event.url,locals.user!.settings?.action,config);
  const action=resolveAction(url.searchParams,locals.user!.settings?.action,config);
  const filters=v.safeParse(activityFiltersSchema,url.searchParams.get('section')==='activity'?Object.fromEntries(url.searchParams):{});
  if(!filters.success)error(400,'Choose valid Activity filters.');
  const context = { action, activityFilters: filters.output };
  if (url.searchParams.get('section') || action !== 'watch' || !config.features.screen)
    return { ...context, overview: { heroes: [], heroNext: null } };
  const read = homeData(locals.user!.id, config);
  return { ...context, overview: isMainPageRequest(event) ? streamMainPage(read, event.request.signal) : await read };
}) satisfies PageServerLoad;
