<!-- Discover, for one type: what stands on top, what you are in the middle of, and rows about that type for as long as someone scrolls. The same page as For You, with other rows. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Button, Hero, Section, Waiting, type Featured } from 'coastal';
  import type { LibraryType } from '#lib/library-types.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import type { MediaView } from '#lib/ui/types.js';
  import type { Film } from '../card/film';
  import { growing } from '../card/growing.svelte';
  import { Known } from '../card/known.svelte';
  import Title from '../card/Title.svelte';
  import { trailerOf } from '../card/trailers';
  import Feed from '../Feed.svelte';
  import { listened, type Fixed, type Kind } from '../for-you/spread';
  import { visitOf } from '../for-you/visit.svelte';
  import Lead from '../library/Lead.svelte';
  import { worksOf, type Shelf } from '../library/shelf.svelte';
  import { isOf } from '../narrow';
  import Progress from '../progress/Progress.svelte';
  import Marks from '../title/Marks.svelte';
  import { heroOf, shownOf } from '../titles';

  let { type, heroes = [], featured = false }: {
    type: LibraryType;
    /** What stands on top of movies and shows: what someone chose, or a few from the library. */
    heroes?: MediaView[]; featured?: boolean;
  } = $props();
  const may = $derived(page.data.capabilities), me = $derived(page.data.user?.id ?? '');
  const revision = $derived(contentRevisionKey(page.data, ['tracking', 'social']));
  const known = new Known(() => ({ friends: !!may.social, taste: !!page.data.experimentalCardTasteScores && !!page.data.tastePublication, scope: contentRevisionKey(page.data, ['social']) }));
  $effect(() => known.stop);
  const kind: Kind = untrack(() => (type === 'music' ? 'album' : type)), watched = kind === 'movie' || kind === 'show', going = kind === 'book' || kind === 'comic' || kind === 'game' ? kind : undefined;
  const fits = (item: ShelfItem) => isOf(shownOf(item).kind, kind);

  // A few from the library are picked once for a visit: looking at the page again does not shuffle them. Featured ones are always as they are now.
  let picked = $state.raw(untrack(() => heroes)), chosen = untrack(() => featured);
  $effect(() => { const now = heroes, is = featured; untrack(() => { if (is || chosen || !picked.length) picked = now; chosen = is; }); });
  let lead = $state(0);
  const tops = $derived(watched ? picked.filter(fits) : []);
  /** Where each trailer is, once it was asked for. `null`: it has none. */
  let trailers = $state.raw<Record<string, Film | null>>({});
  $effect(() => {
    const id = tops[lead]?.id;
    if (!id || !may.playback || untrack(() => id in trailers)) return;
    void trailerOf(id).then((film) => { trailers = { ...trailers, [id]: film ?? null }; }, () => { trailers = { ...trailers, [id]: null }; });
  });
  const filmOf = (id: string): Featured['trailer'] => (!may.playback || trailers[id] === null ? undefined : trailers[id] ?? { wait: true });
  const leads = $derived(tops.map((item) => heroOf(item, { trailer: filmOf(item.id) })));

  // The rows and what is in them outlive the page, so whoever opens a title and comes back finds them where they were.
  const visit = untrack(() => visitOf(me, !!may.personalisation, `discover ${kind}`, { kind })), { fresh, friends } = visit;
  /** What plays often stands above all albums. */
  const heard = untrack(() => (kind === 'album' ? visitOf(me, false, 'music', { own: listened }) : undefined));
  $effect(() => { const now = contentRevisionKey(page.data, ['tracking']); untrack(() => void heard?.refresh(now)); });
  // As plain answers: the session check every minute brings new data that says the same, and the rows are not asked for again because of it.
  const suits = $derived(watched && !!may.personalisation), social = $derived(watched && !!may.social);
  $effect(() => { if (suits) void fresh.load(`experiments/recommendations?${new URLSearchParams({ category: 'screen', available: 'false', page: '1', seed: visit.seed })}`); });
  $effect(() => { revision; if (social) void friends.load('social/popular?category=screen', true); });
  // What someone just did changes what comes next, not what is there.
  const did = $derived(contentRevisionKey(page.data, ['tracking']));
  let last = untrack(() => did);
  $effect(() => { if (did !== last) { last = did; void visit.learn(); } });
  const news = $derived((fresh.answer?.items ?? []).filter(fits)), shared = $derived((friends.answer?.items ?? []).filter(fits));
  $effect(() => known.show([...news, ...shared].map(({ id }) => id)));

  /** Between the rows: what is worth finding out about and does not already stand on top. */
  const worth = $derived([...news, ...shared].filter((item): item is MediaView => !('href' in item) && !!item.backdrop && !item.watched && !picked.some(({ id }) => id === item.id))
    .filter((item, at, all) => all.findIndex(({ id }) => id === item.id) === at).slice(0, 5));
  /** Which of the ones that are only here have something. */
  const has = ({ row }: Fixed) => (row === 'new' ? may.personalisation && (fresh.busy || news.length > 0) : row === 'across' ? worth.length > 0 : row === 'friends' ? may.social && ((friends.busy && !friends.answer) || shared.length > 0) : worth.length > 1);
  const open = (id: string) => void goto(`/media/${id}`);

  /** The newest of what is read or played, for the top while nothing is begun. */
  const shelf = untrack(() => (going ? worksOf(going, me) as Shelf<ShelfItem> : undefined));
  $effect(() => { void did; untrack(() => void shelf?.load()); });
  const newest = $derived([...(shelf?.all?.titles ?? [])].sort((one, other) => other.added.localeCompare(one.added)).slice(0, 5).map(({ id }) => id)); // by hand: as many as take turns on For You
  const visits = $derived([...(heard?.items.length ? [heard] : []), visit]);
</script>

{#snippet actions(it: Featured)}
  {@const item = tops.find(({ id }) => id === it.id)}
  <Button material="clear" icon="info" label="Learn more" onclick={() => open(it.id)} />
  {#if item}<Marks {item} />{/if}
{/snippet}
{#snippet cards(items: ShelfItem[])}{#each items as item (item.id)}<Title title={shownOf(item)} {known} />{/each}{/snippet}
{#snippet waiting()}<Waiting caption />{/snippet}
{#snippet between(item: MediaView)}
  <Hero place="across" titles={[heroOf(item)]} onopen={() => open(item.id)}>
    {#snippet actions()}<Button material="clear" icon="info" label="Learn more" onclick={() => open(item.id)} /><Marks {item} />{/snippet}
  </Hero>
{/snippet}
{#snippet first({ row }: Fixed)}
  {#if row === 'new'}<Section title="New to you" instead={news.length ? undefined : waiting}>{@render cards(news)}</Section>
  {:else if row === 'across'}{@render between(worth[0]!)}
  {:else if row === 'friends'}<Section title="With friends" instead={shared.length ? undefined : waiting}>{@render cards(shared)}</Section>
  {:else}<Section title="Worth a look" steps>{#each worth.slice(1) as item (item.id)}<Title large title={shownOf(item)} {known} />{/each}</Section>{/if}
{/snippet}
{#snippet hero()}{#if going && shelf}<Lead kind={going} revision={did} {newest} cards={shelf.cards} />{:else}<Hero titles={leads} bind:shown={lead} covered={growing.busy} {actions} />{/if}{/snippet}
{#snippet above()}{#if kind !== 'album'}<Progress who={me} {known} {revision} filter={{ type: kind === 'movie' ? 'film' : kind === 'show' ? 'series' : kind, here: false }} />{/if}{/snippet}

{#key me}<Feed hero={going || leads.length ? hero : undefined} {above} {visits} {known} {first} {has} />{/key}
