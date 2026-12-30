import { redirect } from '@sveltejs/kit';
import { libraryTypeEnabled, libraryTypeOf, libraryTypes } from '#lib/library-types.js';
import { getFeatureConfig } from '#lib/server/features.js';
import { homeData } from '#lib/server/queries/home.js';
import type { PageServerLoad } from './$types';

/** While nothing is featured, this many titles from the library stand on top, others on each visit. */
const RANDOM = 5;

/** Discover is about one type: the one asked for, or the first there is. Only what stands on top comes from here, and every row asks for its own titles once it is on the page. */
export const load = (async ({ locals, url, depends }) => {
  depends('coast:hero');
  const config = await getFeatureConfig(locals.user!.id), asked = libraryTypeOf(url.searchParams), type = asked && libraryTypeEnabled(config, asked) ? asked : libraryTypes.find((one) => libraryTypeEnabled(config, one));
  if (!type) redirect(307, '/for-you');
  if (type !== asked) redirect(307, `/discover?kind=${type}`);
  // A managed profile has Discover for movies and shows only.
  if (config.libraryOnly && type !== 'movie' && type !== 'show') redirect(307, `/library?kind=${type}`);
  if (type !== 'movie' && type !== 'show') return { type, heroes: [], featured: false };
  const { heroes } = await homeData(locals.user!.id, config, RANDOM);
  return { type, heroes, featured: heroes.some(({ id }) => config.featuredHeroIds.includes(id)) };
}) satisfies PageServerLoad;
