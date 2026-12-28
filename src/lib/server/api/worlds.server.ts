import { withReadCancellation } from '#lib/server/db/read-cancellation.js';
import { worldData, worldsFor } from '#lib/server/queries/worlds.js';
import { mediaViewsForIds } from '#lib/server/queries/media.js';
import type { MediaView } from '#lib/ui/types.js';

/** All of them, each with one picture for a list, or one with everything in it. */
export async function handleWorlds(userId: string, id: string | undefined, signal: AbortSignal) {
  return withReadCancellation(signal, async () => {
    if (id) return worldData(userId, id);
    const all = await worldsFor(userId);
    const cards = new Map((await mediaViewsForIds(userId, all.flatMap(({ ids }) => ids.slice(0, 4)))).map((item): [string, MediaView] => [item.id, item]));
    return { worlds: all.map(({ id, name, titles, have, seen, ids }) => { const shown = ids.slice(0, 4).flatMap((one) => cards.get(one) ?? []); return { id, name, titles, have, seen, item: shown.find(({ backdrop }) => backdrop) ?? shown[0] ?? null }; }) };
  });
}
