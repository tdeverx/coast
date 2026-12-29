import type { Conversation } from '#lib/social/words.js';
import { api, ApiError } from '#lib/ui/client.js';
import { asker } from '../ask.svelte';

/** Every place that takes stars back asks the same thing. */
export function askUnrate(run: () => unknown) {
  asker.now = {
    title: 'Remove your stars?', message: 'The words of your review go with them. You can’t get them back.',
    yes: 'Remove', danger: true, run: () => void run(),
  };
}

/**
 * Without stars there is no review, so its words are erased along with them. Whoever wrote some is asked first,
 * and `run` goes on after a yes. Says whether there was nothing to ask.
 */
export async function mayUnrate(id: string, run: () => unknown, game = false) {
  const said = await api<Conversation>(`social/words?view=title&workId=${id}`, undefined, 'GET').catch(cause => {
    // Without Social, or for something nobody can review, there are no words.
    if (cause instanceof ApiError && [403, 404].includes(cause.status)) return;
    throw cause;
  });
  // An episode has its own stars but shares the conversation of its show. Editions of a game share both.
  const mine = said && (game || said.workId === id) && said.words.some(word => word.kind === 'review' && word.mine && word.body);
  if (mine) askUnrate(run);
  return !mine;
}
