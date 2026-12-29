import type { Conversation } from '#lib/social/words.js';
import { api, ApiError, sharedReads } from '#lib/ui/client.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { Hands, Spec } from '../page/sheet';
import { shownOf } from '../titles';
import { about, together } from './model';

/** The title sheet and the review editor both use this preview. */
export const preview = sharedReads((id, signal) =>
  api<Conversation>(`social/words?view=title&workId=${id}`, undefined, 'GET', { signal }));

/** One short read for both rows, once the page comes near them. A different issue has its own conversation. */
export function discussions(hands: Hands, of: () => ShelfItem | undefined) {
  const item = $derived(hands.social && hands.can.social ? of() : undefined);
  const title = $derived(item && shownOf(item));
  const id = $derived(title && about(title).id);
  let wanted = $state(false);
  let answer = $state.raw<Conversation>();
  let missing = $state(false);

  $effect(() => {
    const revision = hands.socialRevision;
    const work = id;
    answer = undefined;
    missing = false;
    if (!wanted || !work) return;
    const reading = new AbortController();
    const { signal } = reading;
    void preview(work, revision, signal).then(result => {
      if (!signal.aborted) answer = result;
    }, cause => {
      if (!signal.aborted && cause instanceof ApiError && [403, 404].includes(cause.status)) missing = true;
    });
    return () => reading.abort();
  });

  const rows = $derived.by((): Spec[] => {
    if (!title || missing) return [];
    const words = answer?.words ?? [];
    const round = {
      title, bare: true, words: words.filter(word => word.kind === 'comment'),
      waiting: answer?.waiting[answer.workId] ?? 0,
    };
    const said = words.filter(word => word.kind === 'review').map(word => ({ title, word }));
    return [
      { ...together('comments', { as: 'comments', round }), ask: () => { wanted = true; } },
      together('reviews', { as: 'words', name: 'Reviews from friends', said, on: 'thing', review: about(title) }),
    ];
  });
  return { get rows() { return rows; } };
}
