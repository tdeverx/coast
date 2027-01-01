import { untrack } from 'svelte';
import { page } from '$app/state';
import { RETAINED_PAGE_LIMIT } from '#lib/page-window.js';
import type { Chat, Said } from '#lib/clubs/model.js';
import type { Conversation, Word, WordInput, WordPlace } from '#lib/social/words.js';
import { api, ApiError, change, message } from '#lib/ui/client.js';
import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
import { changed } from '../card/menu/changed.svelte';
import { told } from '../notes/told';
import type { Talk } from './model';
import { preview } from './title.svelte';
import { askUnrate } from './unrate';

type Way = {
  /** What was said on the pages from `from` to `to`. */
  read: (from: number, to: number, signal: AbortSignal) => Promise<Conversation>;
  /** Each answer is all there is up to that page, in its order, so nothing is put together here. */
  whole?: boolean;
  send: (body: string, workId: string, parentId?: string) => Promise<unknown>;
  edit: (id: string, body: string) => Promise<unknown>;
  remove: (id: string) => Promise<unknown>;
  react: (id: string, emoji: string | null) => Promise<unknown>;
};
const query = (all: Record<string, string>) => new URLSearchParams(all);
/** On a title it is between friends. */
function onTitle(topic: Talk, revision: () => string): Way {
  const about = { view: topic.view === 'write' ? 'title' : topic.view, workId: topic.title.id, ...topic.view === 'review' && { reviewId: topic.reviewId } };
  return {
    read: (from, to, signal) => topic.view === 'write' ? preview(topic.title.id, revision(), signal)
      : api<Conversation>(`social/words?${query({ ...about, ...to > 1 && { page: String(to) }, ...from < to && { firstPage: String(from) } })}`, undefined, 'GET', { signal }),
    send: (body, workId, parentId) => change('social/words', { kind: 'comment', workId, body, parentId: parentId ?? (topic.view === 'review' ? topic.reviewId : undefined) } satisfies WordInput),
    edit: (id, body) => change(`social/words/${id}`, { body }, 'PATCH'),
    remove: id => change(`social/words/${id}`, undefined, 'DELETE'),
    react: (id, emoji) => change('social/reactions', { targetKind: 'word', targetId: id, emoji }),
  };
}
const nowhere: WordPlace = { at: null, finished: false, unit: 'seconds', season: null, episode: null, track: null };
/** In a club it is between its members, about one of the things it is on, or about nothing in particular. */
function inClub(topic: Extract<Talk, { view: 'club' | 'chat' }>): Way {
  const base = `clubs/${topic.club.id}`, chats = topic.view === 'chat', at = chats ? `${base}/chat` : `${base}/words`;
  return {
    whole: true,
    async read(_, pages, signal) {
      if (!chats) {
        const said = await api<Said>(`${at}?${query({ track: topic.track, pages: String(pages) })}`, undefined, 'GET', { signal });
        return { ...said, waiting: { [said.workId]: said.waiting }, stars: null };
      }
      const { messages, more } = await api<Chat>(`${at}?pages=${pages}`, undefined, 'GET', { signal });
      return { words: messages.map(one => ({ ...one, kind: 'comment', workId: '', parentId: null, canReply: false, place: nowhere, sealed: false, stars: null })), waiting: {}, more, workId: topic.club.id, here: nowhere, stars: null };
    },
    send: (body, _, parentId) => change(at, chats ? { body } : { track: topic.track, body, parentId }),
    edit: (id, body) => change(`${at}/${id}`, { body }, 'PATCH'),
    remove: id => change(`${at}/${id}`, undefined, 'DELETE'),
    react: (id, emoji) => change(`${base}/feel`, { kind: chats ? 'message' : 'word', id, emoji }),
  };
}
/** by hand: while the group chat is open someone may answer any moment, in milliseconds */
const LIVE = 10_000;

/** Kept only while the side is open. Every refresh uses this reader's current access and progress. */
export function conversation(topic: Talk) {
  const revision = $derived(contentRevisionKey(page.data, topic.view === 'club' || topic.view === 'chat' ? ['clubs', 'tracking'] : ['social', 'tracking']));
  const way: Way = topic.view === 'club' || topic.view === 'chat' ? inClub(topic) : onTitle(topic, () => revision);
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
      const words = new Map(first || way.whole ? [] : data?.words.map(word => [word.id, word] as const));
      for (let start = first && !way.whole ? 1 : through; start <= through; start += RETAINED_PAGE_LIMIT) {
        const at = Math.min(through, start + RETAINED_PAGE_LIMIT - 1);
        const result = await way.read(start, at, signal);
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
  $effect(() => {
    if (topic.view !== 'chat') return;
    const clock = setInterval(() => { if (!document.hidden && !loading && !sending) void load(true); }, LIVE);
    return () => clearInterval(clock);
  });

  const what = topic.view === 'chat' ? 'Your message' : 'Your comment';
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
    const { workId } = data;
    return save(what, () => way.send(body, workId, parentId));
  }

  function edit(id: string, body: string) {
    return save(what, () => way.edit(id, body));
  }

  function remove(word: Word) {
    return save(word.kind === 'review' ? 'Your review' : what, () => way.remove(word.id));
  }

  function react(word: Word, sign: string) {
    const undo = word.reactions.some(item => item.mine && item.emoji === sign);
    return save('Your reaction', () => way.react(word.id, undo ? null : sign));
  }
  return {
    get data() { return data; },
    get failed() { return failed; },
    get missing() { return missing; },
    get sending() { return sending; },
    get wrong() { return wrong; },
    get review() { return review; },
    get stars() { return stars; },
    send, rate, react, edit, remove, more: () => load(), again: () => void load(true),
  };
}
