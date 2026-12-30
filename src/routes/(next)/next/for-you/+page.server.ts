import { redirect } from '@sveltejs/kit';
import { getFeatureConfig } from '#lib/server/features.js';
import { homeData } from '#lib/server/queries/home.js';
import { libraryArrives } from '#lib/server/queries/library-arrives.js';
import type { PageServerLoad } from './$types';

/** While nothing is featured, this many titles from the library stand on top, others on each visit. */
const RANDOM = 5;

/** Only what stands on top. Every row asks for its own titles once it is on the page. */
export const load = (async ({ locals, depends, url }) => {
  const config = await getFeatureConfig(locals.user!.id);
  if (url.searchParams.get('view') === 'friends') {
    if (!config.features.social || config.libraryOnly || config.homeOwnerId) redirect(307, '/for-you');
    return { friends: true, heroes: [], featured: false, screen: config.features.screen };
  }
  depends('coast:hero');
  const { heroes } = await homeData(locals.user!.id, config, RANDOM);
  // Whether someone chose them, or they are a few from the library.
  return { friends: false, heroes, featured: heroes.some(({ id }) => config.featuredHeroIds.includes(id)), screen: config.features.screen, arrives: heroes.length || !config.features.screen || config.homeOwnerId ? undefined : await libraryArrives(locals.user!) };
}) satisfies PageServerLoad;
