import { error, json } from '@sveltejs/kit';
import { getTmdb } from '#lib/providers/tmdb/connection.server.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({locals, url, request}) => {
  if (locals.user?.role !== 'admin') error(403, 'Administrator access is required.');
  const id = url.searchParams.get('id');
  const query = url.searchParams.get('q')?.trim();
  if (id && !/^(movie|tv)\/[1-9]\d{0,12}$/.test(id)) error(400, 'Unknown title.');
  if (!id && !query && !url.searchParams.has('shuffle')) error(400, 'Choose a title or enter a search.');
  const provider = await getTmdb().catch(() => null);
  if (!provider) error(503, 'TMDB is unavailable. Choose a preview title or reconnect TMDB in Settings.');
  const headers = {'Cache-Control':'private, no-store'};
  if (id) return json(await provider.awardArtwork(id, request.signal), {headers});
  const items = query ? await provider.search(query.slice(0,180)) : await provider.awardDiscovery(request.signal);
  return json(items.map(item=>({id:(item.kind === 'show' ? 'tv/' : 'movie/') + item.externalId, title:item.title, year:item.releaseDate?.slice(0,4) ?? ''})), {headers});
};
