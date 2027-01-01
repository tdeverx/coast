// What For You has, for everything in one place. First what is yours: what you are in the middle of, your library's places, what you follow and wait for, and what you kept for later. The lists you made are on your profile.
// Then what Discover has for one type, for all of them: what Coast picks for you, and what is out there, for as long as you scroll. Who doesn't want to be suggested things has only what is theirs. No looks in here.
import { untrack } from 'svelte';
import { invalidate } from '$app/navigation';
import type { Arrives } from '#lib/server/queries/library-arrives.js';
import type { MediaView } from '#lib/ui/types.js';
import { discover } from '../discover/sheet.svelte';
import { useHub } from '../hub/hub.svelte';
import { keptBy, type Kept } from '../library/kept.svelte';
import type { Far } from '../library/later';
import { own } from '../mix/own.svelte';
import { keptFor } from '../library/lists';
import { features, picks } from '../page/features.svelte';
import { there, type Fill, type Sheet, type Spec } from '../page/sheet';
import { plays } from '../plays.svelte';
import { furthestOf } from '../requests/words';
import { useBar } from '../search/bar.svelte';
import { shownOf } from '../titles';
import { fixedOf } from './fixed.svelte';
import { ofYours, yours } from './spread';
import { isFixed, visitOf, visited } from './visit.svelte';

/** What the server says before the page is there. `featured`: someone chose what stands on top. `screen`: movies and shows are on. `arrives`: their library is not there yet, and why. */
export type Begins = { heroes: MediaView[]; featured: boolean; screen: boolean; arrives?: Arrives };
/** How often it looks whether the library has come in. */
const LOOK = 10_000;
export const forYou = (data: () => Begins): Fill => (hands) => {
  const bar = useBar(), hub = useHub(), picked = picks(() => data().heroes, () => data().featured), some = features(hands, picked);
  // The rows and what is in them outlive the page, so whoever opens a title and comes back finds them where they were.
  const had = untrack(() => visited(hands.me, 'yours')), visit = untrack(() => (hands.can.all ? visitOf(hands.me, hands.personal, 'yours', { rows: (plan) => yours(plan) }) : undefined));
  /** What is under all that is yours. It begins once someone comes near, as nobody should wait for it before. */
  const begun = untrack(() => visited(hands.me, 'for-you')), more = untrack(() => (hands.personal ? visitOf(hands.me, true, 'for-you', { leaves: ofYours, later: true }) : undefined));
  const fixed = untrack(() => more && fixedOf(hands, more, { top: picked, begun: () => more.begun }));
  /** Whether the progress row has anything in it. Not known at first. */
  let going = $state<boolean>();
  /** Nothing at all to show: an account that has not started, on a server with nothing on it yet. */
  const bare = $derived(!picked().length && (going === false || !data().screen) && (!visit || visit.planned && !visit.items.length && !visit.plan?.releases) && !Object.values(bar.counts).some((one) => one?.total));
  /** Until then it has the rows Discover has for movies. */
  let lent = $state.raw<Sheet>();
  $effect(() => { const lends = bare && data().screen; untrack(() => { lent = lends ? discover('movie', () => ({ heroes: [], featured: false }))(hands) : undefined; }); });
  const loans = $derived((lent?.rows ?? []).filter(({ as }) => as === 'visit')), lending = $derived(loans.some((one) => one.as === 'visit' && one.visit().items.some(({ one: row, line }) => (isFixed(row) ? !!one.fixed?.(row) && there(one.fixed(row)!) : typeof line?.filled === 'object'))));
  $effect(() => { if (data().arrives !== 'coming') return; const looks = setInterval(() => void invalidate('coast:hero'), LOOK); return () => clearInterval(looks); });
  // What was kept for later: one of it for tonight, and what of it still has to come, together with what comes out of what you follow.
  const later = untrack(() => keptBy(hands.me));
  const ask = () => later.load(hands.can.all && hands.can.plan);
  $effect(() => { void hands.revision; untrack(() => { if (later.titles) void ask(); }); });
  untrack(() => { later.farOf = ({ id, kind }) => { const { own = [], moves } = hub.requests, one = furthestOf(own, { id, kind }, moves); return one && { state: one.state as Far['state'], moves: moves[one.id] }; }; });
  $effect(() => { const ids = later.unknown; untrack(() => later.cards.want(ids)); });
  const cards = (kept: readonly Kept[]) => kept.flatMap(({ id, line, mark, done, item = later.cards.at(id) }) => {
    if (!item) return [];
    const shown = shownOf(item, true);
    // What downloads looks like what you are in the middle of: its wide picture, and how far it is on it. All others have a poster, an episode that of its show.
    return [{ title: { ...shown, ...(line && { line }), ...(done !== undefined && { facts: { ...shown.facts, done } }) }, wide: done !== undefined, whole: true, ...mark }];
  });
  const kept = $derived<Spec[]>(!data().screen || !hands.can.keep ? [] : [
    { key: 'tonight', as: 'across', item: later.pick, over: 'One for tonight', acts: [
      ...(hands.can.play ? [{ icon: 'play' as const, label: 'Play', onclick: () => { if (later.pick) void plays.media(later.pick.id); } }] : []),
      ...(later.many > 1 ? [{ icon: 'shuffle' as const, label: 'Another one', bare: true, onclick: later.another }] : []),
    ] },
  ]);
  /** It holds its place until its cards are there, as what stands under it is there already. */
  const coming = $derived<Spec[]>(!data().screen || !hands.can.keep ? [] : [{ key: 'coming', as: 'cards', name: 'Still to come', caption: true, ask, waits: !later.ready, cards: later.ready ? cards(later.coming) : [] }]);
  const progress = $derived<Spec[]>(data().screen ? [{ key: 'progress', as: 'progress', filter: { type: 'all', here: false }, onfilled: (filled) => { going = filled; } }] : []);
  // Right under what they are in the middle of, as one press and it is on. Who has none finds it in the sidebar and in the menu of what they have seen.
  const mixed = $derived(hands.can.play && data().screen);
  $effect(() => { void hands.revision; if (mixed) untrack(() => void own.read()); });
  const mix = $derived<Spec[]>(mixed && own.list.length ? [{ key: 'mix', as: 'mix' }] : []);
  /** On their own, since a new one asks for all of it again. */
  const saved = $derived<Spec[]>((hands.can.all ? keptFor(bar.places) : []).map((list) => ({ key: list.id, as: 'list', list })));
  const rows = $derived.by((): Spec[] => (bare ? [...progress, ...loans] : [
    ...progress, ...mix,
    { key: 'places', as: 'places' }, ...coming, ...(visit ? [{ key: 'yours', as: 'visit' as const, visit: () => visit, had }] : []),
    ...kept, ...saved, ...(more ? [{ key: 'more', as: 'visit' as const, visit: () => { more.begin(); return more; }, fixed, had: begun }] : []),
  ]));
  return {
    get top() {
      if (!bare) return some.top;
      if (data().arrives === 'coming') return [{ id: 'empty', name: 'Your library is coming in', story: 'Coast is reading your Jellyfin for the first time. It shows up here by itself, in a few minutes.', sky: 'clear' as const }];
      if (data().arrives === 'connect') return [{ id: 'empty', name: 'Your library goes here', story: 'Sign in to Jellyfin with your own account, and what you have there comes in.', sky: 'clear' as const }];
      return lending ? undefined : [{ id: 'empty', name: 'Nothing here yet', story: `${hands.can.all ? 'Play, save or rate' : hands.can.keep ? 'Play or save' : 'Play'} something and this page starts to fill.`, sky: 'clear' as const }];
    },
    acts: (id) => (bare ? { main: [data().arrives === 'connect' ? { icon: 'server', label: 'Connect Jellyfin', onclick: () => hub.way('services') } : { icon: 'search', label: 'Find something', onclick: () => void bar.show() }] } : some.acts(id)),
    get covered() { return some.covered; }, onturn: some.onturn, get rows() { return rows; },
  };
};
