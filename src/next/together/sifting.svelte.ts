// What friends did, as far as someone narrowed it: by whom, which kind, what they did and when. The server looks for it, so all of the past is in it and not only what the page has already. No looks in here.
import { untrack } from 'svelte';
import { page } from '$app/state';
import { api } from '#lib/ui/client.js';
import type { Known } from '../hub/friends.svelte';
import { kindsFor } from '../media';
import { changed, type Narrow } from '../narrow';
import { keptOn } from '../narrows.svelte';
import type { Hands, Spec } from '../page/sheet';
import { weekRow, weeksOf } from './feed';
import { together, type Feed } from './model';
import { didsFor, sifted, times, type Sift } from './sift';

export function sifting(hands: Hands, people: () => Known[], now: number) {
  const set = keptOn<Sift>('friends', hands.me, { who: '', kind: '', did: '', when: '' });
  const known = $derived(people()), kinds = $derived(kindsFor(page.data)), kind = $derived(kinds.some(({ value }) => value === set.said.kind) ? set.said.kind : '');
  const settings = $derived(([
    { key: 'who', label: 'Who', icon: 'user', value: set.said.who, choices: [{ value: '', label: 'Everyone' }, ...known.toSorted((one, other) => one.name.localeCompare(other.name)).map(({ id, name }) => ({ value: id, label: name, short: name }))], set: set.set('who') },
    ...(kinds.length > 1 ? [{ key: 'kind', label: 'Kind', icon: 'film' as const, value: kind, choices: kinds, set: set.set('kind') }] : []),
    { key: 'did', label: 'What they did', icon: 'eye', value: set.said.did, choices: didsFor(kind), set: set.set('did') },
    { key: 'when', label: 'When', icon: 'calendar', value: set.said.when, choices: times, set: set.set('when') },
  ] satisfies Narrow['settings']).map((one) => (one.choices.some(({ value }) => value === one.value) ? one : { ...one, value: '' })));
  const said = $derived(Object.fromEntries(settings.map(({ key, value }) => [key, value])) as Sift), on = $derived(changed(settings).length > 0);
  /** As one plain word, so that nothing is asked for again because a friend came online. */
  const asks = $derived(on ? new URLSearchParams({ audience: 'friends', shows: 'true', ...sifted(said) }).toString() : '');
  let found = $state.raw<Feed[]>(), failed = $state(false), going: AbortController | undefined, busy = false;
  async function read(first = false) {
    if (first) { going?.abort(); going = new AbortController(); } else if (busy || failed) return;
    const last = first ? undefined : found?.at(-1), signal = going?.signal;
    if (!signal || signal.aborted || !asks || (!first && !(last?.hasMore && last.next))) return;
    busy = true; failed = false;
    try {
      const more = await api<Feed>(`social/feed?${asks}${last ? `&${new URLSearchParams(last.next!)}` : ''}`, undefined, 'GET', { signal });
      if (!signal.aborted) found = last ? [...found!, more] : [more];
    } catch { if (!signal.aborted) failed = true; } finally { if (!signal.aborted) busy = false; }
  }
  // Another question starts over. The same one again, after something changed, keeps what is there until its answer comes.
  $effect(() => { if (asks) untrack(() => { found = undefined; }); });
  $effect(() => { void hands.socialRevision; if (asks) untrack(() => void read(true)); return () => going?.abort(); });
  const again = () => { failed = false; void read(!found); };
  const rows = $derived.by((): Spec[] => {
    const past = weeksOf((found ?? []).flatMap(({ items }) => items), now).map((week) => weekRow(week, now));
    if (failed) return [...past, together('retry', { as: 'more', again })];
    if (!found) return [together('loading', { as: 'more' })];
    return past.length || found.at(-1)?.hasMore ? past : [together('none', { as: 'none', clear: set.clear })];
  });
  return { get on() { return on; }, get narrow(): Narrow | undefined { return known.length ? { settings, clear: set.clear } : undefined; }, get rows() { return rows; }, more: () => void read() };
}
