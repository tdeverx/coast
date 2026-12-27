import type { PageServerLoad } from './$types';

// Only the browser sees a new invitation fragment. Do not render a previous
// cookie's title while the browser is determining which grant to present.
export const load: PageServerLoad = async ({ setHeaders }) => {
  setHeaders({ 'referrer-policy': 'no-referrer', 'cache-control': 'private, no-store' });
  return {};
};
