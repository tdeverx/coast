import { untrack } from 'svelte';
import { page } from '$app/state';
import type { Highlights } from '#lib/social/highlights.js';
import type { WordCards } from '#lib/social/words.js';
import { api } from '#lib/ui/client.js';
import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
import { useHub } from '../hub/hub.svelte';
import { narrows } from '../narrows.svelte';
import type { Fill, Spec } from '../page/sheet';
import { clubRows, homeRows, pastRows, saidOn, weeksOf } from './feed';
import { nightsOf } from './moments';
import { together, type Feed } from './model';
import { sifting } from './sifting.svelte';

/** Friends is a way of Home with no hero. Activity and conversations each have their own end. */
export const friends: Fill = hands => {
  const hub = useHub();
  const now = Date.now();
  const circle = $derived(hub.friends.accounts.map(one => one.id).sort().join());
  const sift = sifting(hands, () => hub.friends.accounts, now);
  narrows(() => (hands.social ? sift.narrow : undefined));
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
        (first || next) && get<Feed>(`social/feed?${new URLSearchParams({ audience: 'friends', shows: 'true', ...next || {} })}`),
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
  const clubbed = $derived(contentRevisionKey(page.data, ['clubs', 'planning', 'tracking']));
  $effect(() => {
    if (!hands.social) return;
    void clubbed;
    untrack(() => void hub.clubs.read());
  });
  const weeks = $derived(weeksOf(events.flatMap(page => page.items), now));
  const shows = $derived(Object.assign({}, ...events.map(page => page.shows)));
  const said = $derived(saidOn(words));
  function again() {
    failed = false;
    if (!hub.friends.ready) void hub.friends.read();
    else void read(!highlights);
  }
  const rows = $derived.by((): Spec[] => {
    const user = hub.user();
    if (!user || !hands.social) return [];
    // Someone looks for something in what they did, so what is not that makes way.
    if (sift.on) return sift.rows;
    const me = { name: user.username, art: user.settings.profile?.avatar ?? undefined };
    const plan = hub.planning.can;
    const { all } = hub.friends;
    const around = { friends: all, shows, plan }, told = new Set<string>();
    const lately = weeks[0]?.items.slice(0, events[0]?.items.length) ?? [];
    const top = highlights && homeRows(said, highlights, all, me, plan ? hub.planning.open : [], hub.may().parties, around, told, lately);
    const past = top ? pastRows(weeks, !!events.at(-1)?.hasMore, now, around, told, nightsOf(highlights!, around, now), top.rounds, top.asks) : [];
    if (failed || !hub.friends.ready && hub.friends.failed) return [...clubRows(hub.clubs.all, top?.rows ?? []), ...past, together('retry', { as: 'more', again })];
    if (!top) return [together('loading', { as: 'more' })];
    return [...clubRows(hub.clubs.all, top.rows), ...past];
  });
  return { name: 'Friends', get rows() { return rows; }, onend: () => (sift.on ? sift.more() : void read()) };
};
