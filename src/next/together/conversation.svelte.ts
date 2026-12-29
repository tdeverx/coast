import { untrack } from 'svelte';
import { page } from '$app/state';
import type { Conversation, Word, WordInput } from '#lib/social/words.js';
import { api, ApiError, change } from '#lib/ui/client.js';
import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
import { changed } from '../card/menu/changed.svelte';
import { told } from '../notes/told';
import type { Talk } from './model';

/** Kept only while the side is open. Every refresh uses this reader's current access and progress. */
export function conversation(topic: Talk) {
  const revision = $derived(contentRevisionKey(page.data, ['social', 'tracking']));
  const query = new URLSearchParams({
    view: topic.view === 'write' ? 'title' : topic.view,
    workId: topic.title.id,
    ...topic.view === 'review' && { reviewId: topic.reviewId },
  });
  let data = $state.raw<Conversation>();
  let failed = $state(false);
  let missing = $state(false);
  let sending = $state(false);
  let loading = $state(false);
  let reading: AbortController | undefined;
  let number = 0;

  async function load(first = false) {
    if (first) {
      reading?.abort();
      reading = new AbortController();
    } else if (loading || failed || !data?.more || topic.view === 'write') return;
    const signal = reading?.signal;
    if (!signal || signal.aborted) return;
    const at = first ? 1 : number + 1;
    loading = true;
    failed = false;
    try {
      const path = `social/words?${query}${at > 1 ? '&page=' + at : ''}`;
      const result = await api<Conversation>(path, undefined, 'GET', { signal });
      if (signal.aborted) return;
      number = at;
      if (!first && data) {
        const seen = new Set(data.words.map(word => word.id));
        result.words = [...data.words, ...result.words.filter(word => !seen.has(word.id))];
      }
      data = result;
      missing = false;
    } catch (error) {
      if (signal.aborted) return;
      missing = error instanceof ApiError && [401, 403, 404].includes(error.status);
      if (missing) data = undefined;
      failed = true;
    } finally {
      if (!signal.aborted) loading = false;
    }
  }
  $effect(() => {
    void revision;
    untrack(() => void load(true));
    return () => reading?.abort();
  });

  const review = $derived(data?.words.find(word => word.kind === 'review' && (topic.view === 'review' || word.mine)));
  const stars = $derived(data?.stars ?? 0);
  async function save(what: string, run: () => Promise<unknown>) {
    if (sending) return false;
    sending = true;
    try {
      await run();
      return true;
    } catch (error) {
      told.failed(what, error);
      return false;
    } finally {
      sending = false;
    }
  }

  function rate(value: number, body?: string) {
    const workId = data?.workId;
    if (!workId) return false;
    return save('Your review', async () => {
      if (value) await change('social/words', { kind: 'review', workId, stars: value, body } satisfies WordInput);
      else await change('ratings', { mediaId: workId, value: null });
      changed.set(workId, { rating: value || undefined });
    });
  }

  async function send(body: string, parentId?: string) {
    if (!data) return false;
    if (topic.view === 'write') {
      if (stars) return rate(stars, body);
      told.failed('Your review', new Error('Choose your stars first.'));
      return false;
    }
    const input: WordInput = {
      kind: 'comment', workId: data.workId, body,
      parentId: parentId ?? (topic.view === 'review' ? topic.reviewId : undefined),
    };
    return save('Your comment', () => change('social/words', input));
  }

  function edit(id: string, body: string) {
    return save('Your comment', () => change(`social/words/${id}`, { body }, 'PATCH'));
  }

  function remove(word: Word) {
    return save(word.kind === 'review' ? 'Your review' : 'Your comment',
      () => change(`social/words/${word.id}`, undefined, 'DELETE'));
  }

  function react(word: Word, sign: string) {
    const undo = word.reactions.some(item => item.mine && item.emoji === sign);
    return save('Your reaction', () => change('social/reactions', {
      targetKind: 'word', targetId: word.id, emoji: undo ? null : sign,
    }));
  }
  return {
    get data() { return data; },
    get failed() { return failed; },
    get missing() { return missing; },
    get sending() { return sending; },
    get review() { return review; },
    get stars() { return stars; },
    send, rate, react, edit, remove, more: () => void load(), again: () => void load(true),
  };
}
