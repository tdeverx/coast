// Asks for everything that was kept and is not here, one after the other, each the way its own menu would begin.
import { api, change } from '#lib/ui/client.js';
import { requestCost, type RequestDestination } from '#lib/media/requests.js';
import { changed } from '../card/menu/changed.svelte';
import { seasonsOf, serversFor, startOf, stateOf } from '../card/menu/request';

/** How many were asked for. It stops when no more requests are left, and passes over what cannot be asked for. */
export async function requestAll(titles: readonly { id: string; series: boolean }[], on: (id: string) => void = () => {}): Promise<{ asked: number; full: boolean }> {
  let asked = 0;
  for (const { id, series } of titles) {
    try {
      const { destinations } = await api<{ destinations: RequestDestination[] }>(`requests/options?mediaId=${id}`, undefined, 'GET');
      // Every season it can still take.
      const seasons = series ? [...new Set(destinations.flatMap((one) => seasonsOf(one, false).filter(({ open }) => open).map(({ number }) => number)))] : [];
      const start = startOf(destinations, seasons, false), server = serversFor(destinations, start.sharp).find((one) => one.id === start.server);
      const open = series ? seasonsOf(server, start.sharp).filter((one) => one.open).map(({ number }) => number) : [], left = server?.variants[start.sharp ? 'fourK' : 'standard']?.quotaRemaining;
      // What others asked for already takes none of what is left.
      let free = left ?? Infinity;
      const variant = server?.variants[start.sharp ? 'fourK' : 'standard'], picked = open.filter((one) => { const cost = requestCost(variant, [one]); if (cost > free) return false; free -= cost; return true; });
      if (left === 0 && !stateOf(server, start.sharp, series, picked).ready) return { asked, full: true };
      if (!stateOf(server, start.sharp, series, picked).ready) continue;
      await change('requests', { mediaId: id, instanceId: start.server, is4k: start.sharp, seasons: picked, watchlist: true });
      asked += 1; changed.set(id, { request: 'asked' }); on(id);
    } catch { /* This one stays where it is, and can still be asked for by itself. */ }
  }
  return { asked, full: false };
}
