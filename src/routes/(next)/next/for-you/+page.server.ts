import { getFeatureConfig } from '#lib/server/features.js';
import { homeData } from '#lib/server/queries/home.js';
import type { PageServerLoad } from './$types';

/** While nothing is featured, this many titles from the library stand on top, others on each visit. */
const RANDOM = 5;

/** Only what stands on top. Every row asks for its own titles once it is on the page. */
export const load = (async ({ locals, depends }) => {
  depends('coast:hero');
  const config = await getFeatureConfig(locals.user!.id);
  const { heroes } = await homeData(locals.user!.id, config, RANDOM);
  // Whether someone chose them, or they are a few from the library.
  return { heroes, featured: heroes.some(({ id }) => config.featuredHeroIds.includes(id)), screen: config.features.screen };
}) satisfies PageServerLoad;
