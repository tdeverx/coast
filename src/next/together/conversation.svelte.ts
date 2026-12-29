import { untrack } from 'svelte';
import { page } from '$app/state';
import { RETAINED_PAGE_LIMIT } from '#lib/page-window.js';
import type { Conversation, Word, WordInput } from '#lib/social/words.js';
import { api, ApiError, change, message } from '#lib/ui/client.js';
import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
import { changed } from '../card/menu/changed.svelte';
import { told } from '../notes/told';
import type { Talk } from './model';
import { preview } from './title.svelte';
import { askUnrate } from './unrate';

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
  /** Why the last thing was not kept. The side is open, and what the pill would say waits until it is closed. */
  let wrong = $state<string>();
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
    loading = true;
    failed = false;
    try {
      // Replace all the pages the reader reached together. Publishing page one
      // mid-refresh collapses the list and loses the place of a late reply.
      const through = first ? Math.max(1, number) : number + 1;
      const words = new Map(first ? [] : data?.words.map(word => [word.id, word] as const));
      for (let start = first ? 1 : through; start <= through; start += RETAINED_PAGE_LIMIT) {
        const at = Math.min(through, start + RETAINED_PAGE_LIMIT - 1);
        const params = new URLSearchParams(query);
        if (at > 1) params.set('page', String(at));
        if (start < at) params.set('firstPage', String(start));
        const result = await (topic.view === 'write' ? preview(topic.title.id, revision, signal)
          : api<Conversation>(`social/words?${params}`, undefined, 'GET', { signal }));
        if (signal.aborted) return;
        for (const word of result.words) words.set(word.id, word);
        if (at === through || !result.more) {
          number = at;
          data = { ...result, words: [...words.values()] };
          break;
        }
      }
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
    wrong = undefined;
    try {
      await run();
      return true;
    } catch (error) {
      wrong = message(error);
      told.failed(what, error);
      return false;
    } finally {
      sending = false;
    }
  }

  function rate(value: number, body?: string, sure = false): false | Promise<boolean> {
    const workId = data?.workId;
    if (!workId) return false;
    if (!value && review?.body && !sure) {
      askUnrate(() => rate(0, undefined, true));
      return false;
    }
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
      wrong = 'Choose your stars first.';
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
    get wrong() { return wrong; },
    get review() { return review; },
    get stars() { return stars; },
    send, rate, react, edit, remove, more: () => void load(), again: () => void load(true),
  };
}
