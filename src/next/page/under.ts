// What goes on under the page of one thing: what is most like it, more of its genre, and then rows of its kind for as long as someone scrolls. Asked for once someone comes near. No looks in here.
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { Kind, Own } from '../for-you/spread';
import { visitOf } from '../for-you/visit.svelte';
import { screenTopics } from '../titles';
import type { Hands, Spec } from './sheet';

/** `but`: whose page it is, so it is not in them itself. `like`: what the first rows are about. Without it they are about its kind only. */
export function under({ me, personal }: Hands, kind: Kind, but?: string, like?: ShelfItem): Spec {
  const genre = like && !('href' in like) ? screenTopics(like)[0] : undefined;
  const first: Own[] = [...(like && personal && like.kind !== 'collection' ? [{ row: 'like' as const, seed: { item: like, liked: false } }] : []), ...(genre ? [{ row: 'genre' as const, genre, kind }] : [])];
  return { key: 'under', as: 'visit', visit: () => visitOf(me, personal, `under ${but ?? kind}`, { kind, first, but }) };
}
