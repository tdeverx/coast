// Looks up what there is to watch when nothing comes after a movie or a last episode, see `after.ts`.
import { api } from '#lib/ui/client.js';
import type { MediaView } from '#lib/ui/types.js';
import type { Detail } from '../title/pages';
import { nameOf } from '../titles';
import { followsIn, ready, type After } from './after';

/** by hand: how many titles like it are looked at for one that can start */
const TRIES = 3;

const detailOf = (id: string, signal: AbortSignal) => api<Detail>(`media/${id}`, undefined, 'GET', { signal });
/** What of it starts. A show starts with the episode someone is at. */
async function startOf(one: MediaView, signal: AbortSignal): Promise<MediaView | undefined> {
  if (one.kind !== 'show') return one;
  const { next } = await detailOf(one.id, signal);
  return next?.available && !next.playbackPending ? next : undefined;
}

/** Whatever does not answer is left out, so the screen comes in any case. Nothing when even what was watched is not known. */
export async function afterOf(mediaId: string, signal: AbortSignal): Promise<After | undefined> {
  try {
    let detail = await detailOf(mediaId, signal);
    if (detail.item.kind === 'episode' && detail.item.showId) detail = await detailOf(detail.item.showId, signal);
    const seen = detail.item;
    try {
      const next = followsIn(detail), play = next && await startOf(next.to, signal);
      if (next && play) return { seen, ...next, play };
      const { Asks } = await import('../for-you/asks');
      const asks = new Asks('after', signal, true, 1), kind = seen.kind === 'show' ? 'show' as const : 'movie' as const;
      for (const [own, why] of [[{ row: 'like', seed: { item: seen, liked: false } }, `More like ${nameOf(seen)}`], [{ row: 'here', kind }, 'Picked for you']] as const) {
        const cards = (await asks.fill(own).catch(() => undefined))?.cards ?? [];
        for (const to of cards.flatMap(({ title }) => (title.item && title.item.id !== seen.id && ready(title.item) ? [title.item] : [])).slice(0, TRIES)) {
          const play = await startOf(to, signal);
          if (play) return { seen, to, why, play };
        }
      }
    } catch { /* A suggestion is an extra: without it the screen says what was watched. */ }
    return { seen };
  } catch { return undefined; }
}
