import type { Conversation } from '#lib/social/words.js';
import { api, ApiError, sharedReads } from '#lib/ui/client.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { Hands, Spec } from '../page/sheet';
import { shownOf } from '../titles';
import type { Outside, Score } from '../title/outside';
import { about, together } from './model';

/** The title sheet and the review editor both use this preview. */
export const preview = sharedReads((id, signal) =>
  api<Conversation>(`social/words?view=title&workId=${id}`, undefined, 'GET', { signal }));

/** One short read for both rows, once the page comes near them. A different issue has its own conversation. */
export function discussions(hands: Hands, of: () => ShelfItem | undefined, others?: { ask: () => void | Promise<unknown>; readonly said: Outside[]; readonly scores: Score[]; /** That is about one part of it, like an episode, so what was said here of the whole stays on its own page. */ readonly part?: boolean }) {
  const own = $derived(hands.social && hands.can.social);
  const item = $derived(of());
  const title = $derived(item && shownOf(item));
  const id = $derived(title && about(title).id);
  let wanted = $state(false);
  let answer = $state.raw<Conversation>();
  let missing = $state(false);

  $effect(() => {
    const revision = hands.socialRevision;
    const work = own ? id : undefined;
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
    if (!title) return [];
    const words = answer?.words ?? [], open = own && !missing;
    const quotes = (which: 'reviews' | 'comments') => ({ as: 'quotes' as const, of: which, title, own: open, words: words.filter(word => `${word.kind}s` === which) });
    return [
      ...(open ? [{ ...together('comments', { ...quotes('comments'), waiting: answer?.waiting[answer.workId] ?? 0 }), ask: () => { wanted = true; } }] : []),
      // Who does not take part still reads what others made of it.
      ...(open || others ? [{ ...together('reviews', { ...quotes('reviews'), ...(others?.part ? { own: false, words: [] } : {}), scores: others?.scores, outside: others?.said }), ask: others?.ask }] : []),
    ];
  });
  return { get rows() { return rows; } };
}
