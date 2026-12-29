import { untrack } from 'svelte';
import type { Highlights } from '#lib/social/highlights.js';
import type { WordCards } from '#lib/social/words.js';
import { api } from '#lib/ui/client.js';
import { useHub } from '../hub/hub.svelte';
import type { Fill, Spec } from '../page/sheet';
import { activity, homeRows, saidOn } from './feed';
import { together, type Feed } from './model';

/** Friends is a way of Home with no hero. Activity and conversations each have their own end. */
export const friends: Fill = hands => {
  const hub = useHub();
  const now = Date.now();
  const circle = $derived(hub.friends.all.map(one => one.id).sort().join());
  let highlights = $state.raw<Highlights>();
  let words = $state.raw<WordCards[]>([]);
  let events = $state.raw<Feed[]>([]);
  let failed = $state(false);
  let reading: AbortController | undefined;
  let loading = false;

  const read = async (first = false) => {
    if (first) {
      reading?.abort();
      reading = new AbortController();
    } else if (loading || failed) return;
    const signal = reading?.signal;
    if (!signal || signal.aborted) return;
    const older = first ? undefined : events.at(-1);
    const next = older?.hasMore && older.next;
    const more = first || words.at(-1)?.more;
    if (!more && !next) return;
    const get = <T>(path: string) => api<T>(path, undefined, 'GET', { signal });
    loading = true;
    failed = false;
    try {
      const [top, lines, did] = await Promise.all([
        first && get<Highlights>('social/highlights'),
        more && get<WordCards>(`social/words?view=friends&page=${first ? 1 : words.length + 1}`),
        (first || next) && get<Feed>(`social/feed?${new URLSearchParams({ audience: 'friends', ...next || {} })}`),
      ]);
      if (signal.aborted) return;
      if (top) highlights = top;
      if (lines) words = first ? [lines] : [...words, lines];
      if (did) events = first ? [did] : [...events, did];
    } catch {
      if (signal.aborted) return;
      if (first) {
        words = [];
        events = [];
        highlights = undefined;
      }
      failed = true;
    } finally {
      if (!signal.aborted) loading = false;
    }
  };

  $effect(() => {
    if (!hands.social || !hub.friends.ready) return;
    void hands.socialRevision;
    void circle;
    untrack(() => void read(true));
    return () => reading?.abort();
  });
  const older = $derived(activity(events.flatMap(page => page.items), now));
  const react = $derived(events[0]?.items.find(item => item.captionActivity && item.captionActor));
  const said = $derived(saidOn(words));
  function again() {
    failed = false;
    if (!hub.friends.ready) void hub.friends.read();
    else void read(!highlights);
  }
  const rows = $derived.by((): Spec[] => {
    const user = hub.user();
    if (!user || !hands.social) return [];
    const me = { name: user.username, art: user.settings.profile?.avatar ?? undefined };
    const plan = hub.planning.can;
    const first = highlights ? homeRows(said, highlights, hub.friends.all, me, plan ? hub.planning.parties : [], plan, hub.may().parties) : [];
    if (failed || !hub.friends.ready && hub.friends.failed) return [...first, ...older, together('retry', { as: 'more', again })];
    if (!highlights) return [together('loading', { as: 'more' })];
    if (react) first.push(together('react', { as: 'prompt', item: react }));
    return [...first, ...older];
  });
  return { name: 'Friends', get rows() { return rows; }, onend: () => void read() };
};
