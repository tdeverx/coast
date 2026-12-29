import { onDestroy, untrack } from 'svelte';
import { unmarked } from 'coastal/plain';
import type { ProfileRows, ProfileTop } from '#lib/profile/top.js';
import type { WordCards } from '#lib/social/words.js';
import { watchArtworkColour } from '#lib/ui/artwork-colour.js';
import { api, ApiError } from '#lib/ui/client.js';
import { useHub } from '../hub/hub.svelte';
import { listsOf } from '../lists/all.svelte';
import { factsOf } from '../lists/words';
import type { Acts, Fill, Sheet, Spec } from '../page/sheet';
import { picturesOf } from '../pictures';
import { people, saidOn } from '../together/feed';
import { together } from '../together/model';
import { Editing } from './edit.svelte';
import { bestOf, featured, moreFrom, type OpenProfile } from './rows';

/** One fixed top. Only open profiles ask for rows, and the owner alone asks for lists. */
export const profile = (username: string): Fill => hands => {
  const hub = useHub();
  const name = encodeURIComponent(username);
  const lists = listsOf(hands.me);
  let answer = $state.raw<ProfileTop>();
  let stage = $state<'loading' | 'gone' | 'failed'>('loading');
  let revision = $state(0);
  let pages = $state.raw<WordCards[]>([]);
  let further = $state.raw<ProfileRows>();
  let score = $state<number | null>();
  let failed = $state(false);
  let loading = $state(false);
  let reading: AbortController | undefined;
  const again = () => { revision++; };
  const one = $derived(answer && !answer.closed ? answer : undefined);
  const friend = $derived(one?.friend && hub.friends.all.find(person => person.id === one?.id) || undefined);
  // The first roster and the profile arrive independently. Only a later change in membership needs a new read.
  let membership: boolean | undefined;
  $effect(() => {
    if (!hub.friends.ready) return;
    const isFriend = hub.friends.all.some(person => person.name.toLowerCase() === username.toLowerCase());
    if (membership !== undefined && membership !== isFriend) {
      pages = [];
      answer = undefined;
      untrack(again);
    }
    membership = isFriend;
  });

  async function words(ownerId: string, first = false) {
    const signal = reading?.signal;
    if (!signal || signal.aborted || !first && (loading || !pages.at(-1)?.more)) return;
    loading = true;
    try {
      const page = first ? 1 : pages.length + 1;
      const lines = await api<WordCards>(`social/words?view=profile&ownerId=${ownerId}&page=${page}`, undefined, 'GET', { signal });
      if (!signal.aborted) pages = first ? [lines] : [...pages, lines];
    } catch {
      if (!signal.aborted) {
        if (first) pages = [];
        failed = true;
      }
    } finally {
      if (!signal.aborted) loading = false;
    }
  }

  async function read(signal: AbortSignal) {
    stage = 'loading';
    failed = false;
    try {
      const get = <T>(path: string) => api<T>(path, undefined, 'GET', { signal });
      const top = await get<ProfileTop>(`profile/top?username=${name}`);
      if (signal.aborted) return;
      answer = top;
      if (top.closed || !top.mine && !top.friend) pages = [];
      if (top.closed || !top.canCompare) score = undefined;
      further = undefined;
      if (top.closed) return;
      if (top.mine) void lists.load();
      if (top.mine || top.friend) void words(top.id, true);
      if (top.canCompare) {
        void get<{ score: number | null }>(`social/insights?friendId=${top.id}`)
          .then(value => { if (!signal.aborted) score = value.score; })
          .catch(() => { if (!signal.aborted) score = undefined; });
      }
      const rows = await get<ProfileRows>(`profile/rows?username=${name}`);
      if (!signal.aborted) further = rows;
    } catch (cause) {
      if (signal.aborted) return;
      const gone = cause instanceof ApiError && [401, 403, 404].includes(cause.status);
      if (gone || !answer) {
        answer = undefined;
        stage = gone ? 'gone' : 'failed';
      } else failed = true;
    }
  }

  $effect(() => {
    void hands.socialRevision;
    void revision;
    if (!hands.social) {
      answer = undefined;
      stage = 'gone';
      return;
    }
    const controller = reading = new AbortController();
    untrack(() => void read(controller.signal));
    return () => controller.abort();
  });

  function edit(owner: OpenProfile) {
    if (!owner.mine || !owner.edit || owner.id !== hands.me) return;
    hub.editing = new Editing(owner, () => hub.user()?.id === owner.id);
    hub.open = true;
    hub.go('top');
  }
  onDestroy(() => {
    if (!hub.editing || hub.editing.owner.username.toLowerCase() !== username.toLowerCase()) return;
    if (hub.place === 'top') hub.close();
    hub.editing = undefined;
  });

  const look = $derived(hub.place === 'top' && one?.mine && hub.editing?.owner.id === one.id ? hub.editing.look : undefined);
  const painting = $derived(look && one ? {
    ...one, as: look.as, picture: look.picture, story: look.story,
    since: look.since ? one.since : undefined, friends: look.friends ? one.friends : undefined,
  } : answer);
  let tint = $state<string>();
  $effect(() => {
    tint = undefined;
    if (!painting || painting.closed || painting.as !== 'glow' || !painting.picture) return;
    return watchArtworkColour(picturesOf(painting.picture, true).map(unmarked), colour => { tint = colour; });
  });
  const top = $derived(painting && [featured(painting, friend, tint, score)]);
  const acts = (): Acts => {
    if (one?.edit) return { main: [{ icon: 'settings', label: 'Make it yours', onclick: () => edit(one!) }] };
    const who = friend;
    if (!who) return {};
    const join = () => who.joins ? void hub.going.along(who.id) : hub.meet(who.id);
    return {
      main: hub.may().parties ? [{ icon: 'party', label: who.joins ? 'Join' : 'Watch together', onclick: join }] : [],
      more: [{ icon: 'pin', label: 'Pin to the top', pressed: hub.friends.pinned(who), onclick: () => hub.friends.pin(who) }],
    };
  };

  const said = $derived(saidOn(pages));
  const more = () => { if (one) void words(one.id); };
  const favourites = $derived(one && bestOf(one.favourites));
  const rows = $derived.by((): Spec[] => {
    if (!one) return [];
    const rows: Spec[] = [];
    const next = !loading && !failed && pages.at(-1)?.more ? more : undefined;
    if (one.now && friend?.doing) rows.push(together('now', { as: 'watching', people: [friend], onProfile: true }));
    if (said.reviews.length) rows.push(together('reviews', { as: 'words', name: 'Reviews', said: said.reviews, on: 'person', more: next }));
    if (said.comments.length) rows.push(together('comments', { as: 'words', name: 'Comments', said: said.comments, on: 'person', more: next }));
    if (said.waiting.size) rows.push(together('waiting', { as: 'waiting', items: [...said.waiting.values()], more: next }));
    if (failed) rows.push(together('retry', { as: 'more', again }));
    rows.push({ key: 'progress', as: 'progress', username: one.username, filter: { type: 'all', here: false } });
    rows.push(...favourites ?? []);
    if (one.mine && lists.all) {
      const decks = lists.all.map(({ id, name, many, seen, ids }) => {
        const arts = lists.cards.of(ids.slice(0, 4)).flatMap(item => picturesOf(item, false).slice(0, 1));
        return { id, name, line: factsOf(many, seen).join(', '), arts, href: `/lists?view=${id}` };
      });
      rows.push({ key: 'lists', as: 'decks', name: 'Lists', decks,
        ask: () => lists.cards.want(lists.all!.flatMap(list => list.ids.slice(0, 4))) });
    }
    if (further) rows.push(...moreFrom(one.name, further));
    const nights = hub.planning.can ? hub.planning.parties.filter(party =>
      one!.mine || party.host.id === one!.id || party.asked.some(person => person.id === one!.id && person.answer !== 'no')) : [];
    if (nights.length) rows.push(together('plans', { as: 'nights', name: one.mine ? 'Nights with friends' : 'Nights together', nights }));
    if (one.mine) rows.push(people(hub.friends.all));
    return rows;
  });
  const waits = $derived<Sheet['waits']>(answer ? undefined : { stage, what: 'profile', again });
  return {
    get name() { return one?.name ?? answer?.username; },
    get waits() { return waits; }, get top() { return top; }, acts,
    get rows() { return rows; },
  };
};
