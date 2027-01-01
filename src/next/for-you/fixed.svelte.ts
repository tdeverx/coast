// The rows a page of rows has besides those the day brings: what Coast picks for someone, one across the page, what friends watch and the few worth finding out about. Discover has them about one kind, For You about everything. No looks in here.
import { untrack } from 'svelte';
import { page } from '$app/state';
import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { MediaView } from '#lib/ui/types.js';
import { isOf } from '../narrow';
import type { Hands, Spec } from '../page/sheet';
import { hereFirst } from '../pictures';
import { taste } from '../taste/taste.svelte';
import { shownOf } from '../titles';
import { mediumOf, shared as mixed, type Fixed, type Kind } from './spread';
import type { Visit } from './visit.svelte';

/** by hand: how many titles of everything a row has */
const MANY = 60;
/** `kind`: only this. `top`: what stands at the top, which is not worth a look again. `begun`: nothing is asked for before. */
export function fixedOf(hands: Hands, visit: Visit, { kind, top, begun = () => true }: { kind?: Kind; top: () => MediaView[]; begun?: () => boolean }): (one: Fixed) => Spec | undefined {
  const { fresh, friends } = visit, watched = !kind || kind === 'movie' || kind === 'show', fits = (item: ShelfItem) => !kind || isOf(shownOf(item).kind, kind);
  /** What is matched title by title is always there. Of the others only what someone did enough of to go by. */
  const picks = $derived<(Kind | 'screen')[]>(!hands.personal || !begun() ? [] : kind ? (watched || visit.plan?.picks.includes(kind) ? [kind] : [])
    : visit.plan ? [...(visit.plan.media.some(({ medium }) => medium === 'screen') ? ['screen' as const] : []), ...visit.plan.picks.filter((one) => one !== 'movie' && one !== 'show')] : []);
  const social = $derived(watched && hands.social && begun()), both = $derived(contentRevisionKey(page.data, ['tracking', 'social']));
  $effect(() => { for (const of of picks) void fresh[of].load(`experiments/recommendations?${new URLSearchParams({ category: of === 'screen' ? of : mediumOf(of), ...(of !== 'screen' && { kind: of }), available: 'false', page: '1', seed: visit.seed })}`); });
  $effect(() => { void both; if (social) untrack(() => void friends.load('social/popular?category=screen', true)); });
  // What someone just did changes what comes next, not what is there.
  let last = untrack(() => hands.revision);
  $effect(() => { const now = hands.revision; if (now !== last) { last = now; void visit.learn(); } });
  /** What someone does more of comes more often. */
  const share = (of: Kind | 'screen') => 1 + Math.sqrt(visit.plan?.media.find(({ medium }) => medium === (of === 'screen' ? of : mediumOf(of)))?.much ?? 0);
  // They come in together, so none of them moves once it is there.
  const waits = $derived(picks.some((of) => fresh[of].busy)), lists = $derived(picks.map((of) => ({ all: (fresh[of].answer?.items ?? []).filter(fits), share: share(of) })));
  const news = $derived(waits && !kind ? [] : mixed(lists).slice(0, MANY)), shared = $derived((friends.answer?.items ?? []).filter(fits));
  /** Between the rows: what is worth finding out about and does not already stand on top. */
  const worth = $derived([...news, ...shared].filter((item): item is MediaView => !('href' in item) && !!item.backdrop && !item.watched && !top().some(({ id }) => id === item.id))
    .filter((item, at, all) => all.findIndex(({ id }) => id === item.id) === at).slice(0, 5)); // by hand: one across the page and four beside each other
  const cards = (items: ShelfItem[]) => items.map((item) => ({ title: shownOf(item) })).filter(({ title }) => !taste.hidden(title.thing?.workId ?? title.id));
  /** The one across the page is one that is there, if any is, so it is in colour. The others are the cards further down. */
  const wide = $derived(hereFirst(worth)[0]);
  return ({ row }) => (row === 'new' ? { key: 'new', name: 'New to you', as: 'cards', why: true, cards: cards(news), waits }
    : row === 'across' ? wide && { key: 'across', as: 'across', item: wide }
    : row === 'friends' ? { key: 'with', name: 'With friends', as: 'cards', why: true, cards: cards(shared), waits: social && friends.busy && !friends.answer }
    : { key: 'worth', name: 'Worth a look', as: 'cards', large: true, cards: cards(worth.filter((item) => item !== wide)) });
}
