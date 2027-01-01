import { onDestroy, tick, untrack } from 'svelte';
import { page } from '$app/state';
import { unmarked } from 'coastal/plain';
import type { KeptAnswer } from '#lib/profile/kept.js';
import type { ProfileRows, ProfileTop } from '#lib/profile/top.js';
import type { NightsAnswer } from '#lib/recommendations/your-rows.js';
import type { WordCards } from '#lib/social/words.js';
import { watchArtworkColour } from '#lib/ui/artwork-colour.js';
import { api, ApiError, change } from '#lib/ui/client.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import { alikePath } from '../alike/words';
import { historyPath } from '../history/words';
import { useHub } from '../hub/hub.svelte';
import { listsOf } from '../lists/all.svelte';
import { listsRow } from '../lists/row';
import type { Acts, Fill, Sheet, Spec } from '../page/sheet';
import { picturesOf } from '../pictures';
import { told } from '../notes/told';
import { nightOf, type One } from '../for-you/cards';
import { didRow, people, saidOn, starred } from '../together/feed';
import { together, type Feed } from '../together/model';
import { Editing } from './edit.svelte';
import { copyProfile } from './link';
import { keepsOf, type Keeps } from './kept';
import { bestOf, didSeen, featured, moreFrom, saidSeen, type OpenProfile } from './rows';

/** by hand: as many of the last things someone did as a row takes */
const LATELY = 30;

/** One fixed top. Only open profiles ask for rows, and the owner alone asks for lists. What needs friends in Coast, such as words and nights, is only there for those who have them, and never on the page of a managed profile. */
export const profile = (username: string): Fill => hands => {
  const hub = useHub();
  const name = encodeURIComponent(username);
  const lists = listsOf(hands.me);
  let answer = $state.raw<ProfileTop>();
  let stage = $state<'loading' | 'gone' | 'failed'>('loading');
  let revision = $state(0);
  const now = Date.now();
  let pages = $state.raw<WordCards[]>([]);
  let further = $state.raw<ProfileRows>();
  let did = $state.raw<ShelfItem[]>([]);
  let keeps = $state.raw<Keeps[]>([]);
  let been = $state.raw<One[]>([]);
  let score = $state<number | null>();
  let failed = $state(false);
  let loading = $state(false);
  let reading: AbortController | undefined;
  const again = () => { revision++; };
  /** The owner looks at it as a friend does. */
  let away = $state(false);
  const seeAs = (as: boolean) => {
    away = as;
    answer = undefined;
    pages = [];
    again();
  };
  let asking = $state(false);
  async function ask() {
    asking = true;
    try {
      await change('profile/ask', { username });
      if (answer?.closed) answer = { ...answer, asked: true };
    } catch (cause) {
      told.failed(username, cause);
    } finally {
      asking = false;
    }
  }
  const one = $derived(answer && !answer.closed ? answer : undefined);
  const friend = $derived(one?.friend && hub.friends.all.find(person => person.id === one?.id) || undefined);
  // The first roster and the profile arrive independently. Only a later change in membership needs a new read.
  let membership: boolean | undefined;
  $effect(() => {
    if (!hub.friends.ready) return;
    const isFriend = hub.friends.all.some(person => person.page?.toLowerCase() === username.toLowerCase());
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
      const as = away ? '&as=friend' : '';
      const top = await get<ProfileTop>(`profile/top?username=${name}${as}`);
      if (signal.aborted) return;
      answer = top;
      if (top.closed || !top.mine && !top.friend) pages = [];
      if (top.closed || !top.canCompare) score = undefined;
      further = undefined;
      did = [];
      keeps = [];
      been = [];
      if (top.closed) return;
      if (top.mine && hands.can.lists) void lists.load();
      if (hands.social && !top.home && (top.mine || top.friend)) void words(top.id, true);
      if (top.canCompare) {
        void get<{ score: number | null }>(`social/insights?friendId=${top.id}`)
          .then(value => { if (!signal.aborted) score = value.score; })
          .catch(() => { if (!signal.aborted) score = undefined; });
      }
      // Each of these only adds a row. What they don't share is refused, and then there is none.
      const maybe = <T>(path: string, take: (value: T) => void) => void get<T>(path).then(value => { if (!signal.aborted) take(value); }, () => {});
      maybe<Pick<Feed, 'items'>>(`profile/lately?username=${name}`, ({ items }) => {
        const done = items.filter(item => item.captionActivity);
        did = starred(top.shares ? didSeen(done, top.shares) : done).slice(0, LATELY);
      });
      if (!top.shares || top.shares.activity.includes('screen') && top.shares.insights.includes('screen')) maybe<KeptAnswer>(`profile/kept?username=${name}`, ({ kept }) => { keeps = keepsOf(kept); });
      if (hub.planning.can && hands.social && !top.home && !top.shares && (top.mine || top.friend)) maybe<NightsAnswer>('for-you/nights', ({ nights }) => {
        been = nights.filter(night => night.with.length && (top.mine || night.with.some(who => who.username === top.username))).map(nightOf);
      });
      const rows = await get<ProfileRows>(`profile/rows?username=${name}${as}`);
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
  const link = (name: string, title?: string) => ({ icon: 'link' as const, label: 'Copy link to profile', onclick: () => void copyProfile(name, title) });
  const acts = (): Acts => {
    if (away) return { main: [{ icon: 'eye', label: 'Back to yours', onclick: () => seeAs(false) }] };
    if (one?.edit) return {
      main: [{ icon: 'settings', label: 'Make it yours', onclick: () => edit(one!) }],
      more: hands.social && !one.home && hub.friends.accounts.length ? [{ icon: 'eye', label: 'See it as a friend does', onclick: () => seeAs(true) }, link(username)] : [link(username)],
    };
    if (answer?.closed && answer.resting) return {};
    if (answer?.closed) return { main: [{
      icon: 'eye', label: answer.asked ? 'Asked' : 'Ask to see it', disabled: answer.asked, busy: asking, whenBusy: { label: 'Asking' }, onclick: () => void ask(),
    }] };
    const who = friend;
    if (!who) return one ? { more: [link(one.username, one.name)] } : {};
    const join = () => who.joins ? void hub.going.along(who.id) : hub.meet(who.id);
    return {
      main: hub.may().parties && !who.home ? [{ icon: 'party', label: who.joins ? 'Join' : 'Watch together', onclick: join }] : [],
      more: [...(one?.canCompare ? [{ icon: 'friends' as const, label: `You and ${one.name}`, href: alikePath(one.username) }] : []), { icon: 'pin', label: 'Pin to the top', pressed: hub.friends.pinned(who), onclick: () => hub.friends.pin(who) }, link(username, who.name)],
    };
  };

  const said = $derived(saidOn(one?.shares ? pages.map(page => saidSeen(page, one!.shares!)) : pages));
  const more = () => { if (one) void words(one.id); };
  const favourites = $derived(one && bestOf(one.favourites, further?.best));
  const rows = $derived.by((): Spec[] => {
    if (!one) return [];
    const rows: Spec[] = [];
    const next = !loading && !failed && pages.at(-1)?.more ? more : undefined;
    if (one.now && friend?.doing) rows.push(together('now', { as: 'watching', people: [friend], onProfile: true }));
    if (did.length) rows.push(didRow('lately', 'Lately', did, now, 'person', away || one.home ? undefined : historyPath(one.username)));
    if (said.reviews.length) rows.push(together('reviews', { as: 'words', name: 'Reviews', said: said.reviews, on: 'person', more: next }));
    if (said.comments.length) rows.push(together('comments', { as: 'words', name: 'Comments', said: said.comments, on: 'person', more: next }));
    if (said.waiting.size) rows.push(together('waiting', { as: 'waiting', items: [...said.waiting.values()], more: next }));
    if (failed) rows.push(together('retry', { as: 'more', again }));
    // Another profile at home has limits of its own, which this row can't be fitted to.
    if ((!one.shares || one.shares.whole) && (!one.home || one.mine || hands.can.all)) rows.push({ key: 'progress', as: 'progress', username: one.username, filter: { type: 'all', here: false } });
    rows.push(...favourites ?? []);
    if (keeps.length) rows.push(together('keeps', { as: 'keeps', name: one.mine ? 'What you keep up' : `What ${one.name} keeps up`, keeps }));
    if (one.mine && hands.can.lists) rows.push(...listsRow(lists));
    if (further) rows.push(...moreFrom(one.name, further));
    const nights = hub.planning.can && !one.home && !one.shares ? hub.planning.open.filter(party =>
      one!.mine || party.host.id === one!.id || party.asked.some(person => person.id === one!.id && person.answer !== 'no')) : [];
    if (nights.length) rows.push(together('plans', { as: 'nights', name: 'Planned together', nights }));
    if (been.length) rows.push(together('been', { as: 'been', name: one.mine ? 'Nights with friends' : 'Nights together', nights: been }));
    if (one.mine) rows.push(people(hub.friends.all.filter(person => person.page)));
    return rows;
  });
  // A link to someone's lists goes to that row, once what stands over it is there.
  let led = untrack(() => page.url.searchParams.get('section') !== 'lists');
  $effect(() => {
    if (led || !lists.all || !further) return;
    led = true;
    void tick().then(() => hands.show('lists'));
  });
  const waits = $derived<Sheet['waits']>(answer ? undefined : { stage, what: 'profile', again });
  return {
    get name() { return one?.name ?? (answer?.closed && answer.resting || answer?.username); },
    get waits() { return waits; }, get top() { return top; }, acts,
    get rows() { return rows; },
  };
};
