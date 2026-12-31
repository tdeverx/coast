// What Discover has for one type: what you are in the middle of, and rows about that type for as long as someone scrolls. No looks in here.
import { untrack } from 'svelte';
import { goto } from '$app/navigation';
import type { LibraryType } from '#lib/library-types.js';
import type { ProgressExperimentContent } from '#lib/progress-experiment.js';
import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { MediaCardPresentation, MediaView } from '#lib/ui/types.js';
import { page } from '$app/state';
import { listened, type Fixed, type Kind } from '../for-you/spread';
import { visitOf, visited } from '../for-you/visit.svelte';
import { worksOf, type Shelf } from '../library/shelf.svelte';
import { isOf } from '../narrow';
import { TURNS, features, picks } from '../page/features.svelte';
import type { Acts, Fill, Hands, Sheet, Spec } from '../page/sheet';
import { hereFirst, largeOf } from '../pictures';
import { plays } from '../plays.svelte';
import { kindOf } from '../progress/views';
import { Row } from '../rows.svelte';
import { taste } from '../taste/taste.svelte';
import { shownOf, workHero } from '../titles';

/** The top for what is read, heard or played: what you are in the middle of, one after the other, or else the newest. */
function works(hands: Hands, type: 'music' | 'book' | 'comic' | 'game'): Pick<Sheet, 'top' | 'acts' | 'waits'> {
  const row = new Row<ProgressExperimentContent>(), shelf = untrack(() => worksOf(type, hands.me) as Shelf<ShelfItem>), going = type === 'music' ? undefined : kindOf[type];
  $effect(() => { void hands.revision; untrack(() => { if (going) void row.load(`progress/experiment?${new URLSearchParams({ ...going, view: 'continue', page: '1', preview: 'true', heard: 'true' })}`, true); }); return row.stop; });
  const begun = $derived((row.answer?.view === 'continue' ? row.answer.items : []).slice(0, TURNS)), asked = $derived(!going || !!row.answer || !!row.failed);
  // All there is of it is only asked for while nothing is begun.
  $effect(() => { void hands.revision; if (asked && !begun.length) untrack(() => void shelf.load()); });
  const newest = $derived([...(shelf.all?.titles ?? [])].sort((one, other) => other.added.localeCompare(one.added)).slice(0, TURNS).map(({ id }) => id));
  $effect(() => { if (asked && !begun.length) shelf.cards.want(newest); });
  const items = $derived(begun.length ? begun : asked ? newest.flatMap((id) => shelf.cards.at(id) ?? []) : []), none = $derived(asked && !begun.length && (shelf.failed || (!!shelf.all && !newest.length)));
  const acts = (id: string): Acts => {
    const item = items.find((one) => one.id === id);
    if (!item) return {};
    const title = shownOf(item), about = { icon: 'info' as const, label: 'Learn more', onclick: () => void goto(title.href) }, { thing } = title, there = hands.can.play && !!item.available && !!thing;
    if (!there || type === 'game') return { title, main: [about] };
    return { title, more: [about], main: [type === 'music' ? { icon: 'play', label: 'Play', onclick: () => void plays.music(thing) } : { icon: 'book', label: 'trackingProgress' in item && item.trackingProgress?.value && !item.watched ? 'Read on' : 'Read', onclick: () => plays.read(thing) }] };
  };
  const heroOf = (item: ShelfItem) => { const { id, name, line, talls } = shownOf(item), art = largeOf(talls[0]); return type === 'music' ? { id, name, path: line, cover: art ? { art, as: 'record' as const } : undefined, facts: item.year ? [String(item.year)] : undefined } : workHero(item as MediaCardPresentation); };
  return { get top() { return items.map(heroOf); }, acts, get waits() { return items.length || none ? undefined : { stage: 'loading' as const, what: 'title', again: () => {} }; } };
}

/** `heroes`: what stands on top of movies and shows, what someone chose or a few from the library. */
export const discover = (type: LibraryType, data: () => { heroes: MediaView[]; featured: boolean }): Fill => (hands) => {
  const kind: Kind = type === 'music' ? 'album' : type, watched = kind === 'movie' || kind === 'show', fits = (item: ShelfItem) => isOf(shownOf(item).kind, kind);
  const picked = picks(() => data().heroes, () => data().featured), tops = $derived(watched ? picked().filter(fits) : []);
  const top: Pick<Sheet, 'top' | 'acts' | 'waits' | 'covered' | 'onturn'> = type === 'movie' || type === 'show' ? features(hands, () => tops) : works(hands, type);

  // The rows and what is in them outlive the page, so whoever opens a title and comes back finds them where they were.
  const name = `discover ${kind}`, had = untrack(() => visited(hands.me, name)), visit = untrack(() => visitOf(hands.me, hands.personal, name, { kind, plain: !hands.can.all })), { fresh, friends } = visit;
  /** What plays often stands above all albums. */
  const heard = untrack(() => (kind === 'album' ? visitOf(hands.me, false, 'music', { own: listened }) : undefined));
  $effect(() => { const now = hands.revision; untrack(() => void heard?.refresh(now)); });
  const suits = $derived(watched && hands.personal), social = $derived(watched && hands.social), both = $derived(contentRevisionKey(page.data, ['tracking', 'social']));
  $effect(() => { if (suits) void fresh.load(`experiments/recommendations?${new URLSearchParams({ category: 'screen', available: 'false', page: '1', seed: visit.seed })}`); });
  $effect(() => { void both; if (social) void friends.load('social/popular?category=screen', true); });
  // What someone just did changes what comes next, not what is there.
  let last = untrack(() => hands.revision);
  $effect(() => { const now = hands.revision; if (now !== last) { last = now; void visit.learn(); } });
  const news = $derived((fresh.answer?.items ?? []).filter(fits)), shared = $derived((friends.answer?.items ?? []).filter(fits));
  /** Between the rows: what is worth finding out about and does not already stand on top. */
  const worth = $derived([...news, ...shared].filter((item): item is MediaView => !('href' in item) && !!item.backdrop && !item.watched && !picked().some(({ id }) => id === item.id))
    .filter((item, at, all) => all.findIndex(({ id }) => id === item.id) === at).slice(0, 5)); // by hand: one across the page and four beside each other
  const cards = (items: ShelfItem[]) => items.map((item) => ({ title: shownOf(item) })).filter(({ title }) => !taste.hidden(title.thing?.workId ?? title.id));
  /** The one across the page is one that is there, if any is, so it is in colour. The others are the cards further down. */
  const wide = $derived(hereFirst(worth)[0]);
  /** The rows only this page has. */
  const fixed = ({ row }: Fixed): Spec | undefined => (row === 'new' ? { key: 'new', name: 'New to you', as: 'cards', why: true, cards: cards(news), waits: hands.personal && fresh.busy }
    : row === 'across' ? wide && { key: 'across', as: 'across', item: wide }
    : row === 'friends' ? { key: 'with', name: 'With friends', as: 'cards', why: true, cards: cards(shared), waits: hands.social && friends.busy && !friends.answer }
    : { key: 'worth', name: 'Worth a look', as: 'cards', large: true, cards: cards(worth.filter((item) => item !== wide)) });
  return {
    get top() { return top.top; }, get waits() { return top.waits; }, get covered() { return top.covered; }, acts: top.acts, onturn: top.onturn,
    rows: [
      ...(heard ? [{ key: 'heard', as: 'visit' as const, visit: () => heard, had: true }] : [{ key: 'progress', as: 'progress' as const, filter: { type: kind === 'movie' ? 'film' as const : kind === 'show' ? 'series' as const : kind as 'book' | 'comic' | 'game', here: false } }]),
      { key: 'rows', as: 'visit', visit: () => visit, fixed, had },
    ],
  };
};
