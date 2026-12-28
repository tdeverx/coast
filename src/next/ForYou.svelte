<!-- For You: what stands on top, what you are in the middle of, and what is worth finding out about. Every piece is from the kit, and every title from Coast. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Button, Hero, Lazy, Page, Section, Waiting, type Featured } from 'coastal';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import type { MediaView } from '#lib/ui/types.js';
  import type { PageData } from '../routes/(next)/next/for-you/$types';
  import { Known } from './card/known.svelte';
  import Title from './card/Title.svelte';
  import Own from './for-you/Own.svelte';
  import { ENOUGH } from './for-you/cards';
  import { visitOf, type Item, type Line } from './for-you/visit.svelte';
  import { growing } from './card/growing.svelte';
  import type { Film } from './card/film';
  import { trailerOf } from './card/trailers';
  import { isOf, kinds, type Of } from './narrow';
  import { keptOn, narrows } from './narrows.svelte';
  import { useBar } from './search/bar.svelte';
  import Marks from './title/Marks.svelte';
  import Progress from './progress/Progress.svelte';
  import { heroOf, shownOf, type Shown } from './titles';

  let { data }: { data: PageData } = $props();
  const may = $derived(page.data.capabilities), me = $derived(page.data.user?.id ?? '');
  const revision = $derived(contentRevisionKey(page.data, ['tracking', 'social']));
  const known = new Known(() => ({ friends: !!may.social, taste: !!page.data.experimentalCardTasteScores && !!page.data.tastePublication, scope: contentRevisionKey(page.data, ['social']) }));
  $effect(() => known.stop);

  // A few from the library are picked once for a visit: looking at the page again does not shuffle them. Featured ones are always as they are now.
  let picked = $state.raw(untrack(() => data.heroes)), chosen = untrack(() => data.featured);
  $effect(() => { const { heroes, featured } = data; untrack(() => { if (featured || chosen || !picked.length) picked = heroes; chosen = featured; }); });
  let lead = $state(0);

  /** What of it shows. A row with too little that fits is not there. */
  const bar = useBar(), set = untrack(() => keptOn<{ kind: Of; here: '' | 'here' }>('for-you', me, { kind: '', here: '' })), kind = $derived(set.said.kind), here = $derived(set.said.here === 'here'), some = $derived(!!kind || here);
  narrows(() => (data.screen && !bare ? { settings: [
    { key: 'kind', label: 'Kind', icon: 'film', value: kind, choices: kinds, set: set.set('kind') },
    { key: 'here', label: 'Ready to play', icon: 'play', value: set.said.here, choices: [{ value: '', label: 'All of it' }, { value: 'here', label: 'Only what can play now' }], set: set.set('here') },
  ], clear: set.clear } : undefined));
  const keeps = $derived((title: Shown) => isOf(title.kind, kind) && !(here && title.away)), fits = (item: ShelfItem) => !some || keeps(shownOf(item));
  const tops = $derived.by(() => { const fit = picked.filter(fits); return fit.length ? fit : picked; });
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
  const visit = untrack(() => visitOf(me, !!may.personalisation)), { fresh, friends } = visit, plan = $derived(visit.plan), planned = $derived(visit.planned);
  // As plain answers: the session check every minute brings new data that says the same, and the rows are not asked for again because of it.
  const suits = $derived(!!data.screen && !!may.personalisation), social = $derived(!!data.screen && !!may.social);
  $effect(() => { if (suits) void fresh.load(`experiments/recommendations?${new URLSearchParams({ category: 'screen', available: 'false', page: '1', seed: visit.seed })}`); });
  $effect(() => { revision; if (social) void friends.load('social/popular?category=screen', true); });
  // What someone just did changes what comes next, not what is there.
  const did = $derived(contentRevisionKey(page.data, ['tracking']));
  let last = untrack(() => did);
  $effect(() => { if (did !== last) { last = did; void visit.learn(); } });
  $effect(() => () => { visit.left = Date.now(); });
  const news = $derived((fresh.answer?.items ?? []).filter(fits)), shared = $derived((friends.answer?.items ?? []).filter(fits));
  $effect(() => known.show([...news, ...shared].map(({ id }) => id)));

  /** Between the rows: what is worth finding out about and does not already stand on top. */
  const worth = $derived([...news, ...shared].filter((item): item is MediaView => !('href' in item) && !!item.backdrop && !item.watched && (item.kind === 'movie' || item.kind === 'show') && !picked.some(({ id }) => id === item.id))
    .filter((item, at, all) => all.findIndex(({ id }) => id === item.id) === at).slice(0, 5));
  /** Piles, a guide and what goes across the page are not about single titles, so with something set they are not there. */
  const holds = ({ all, own }: Line) => !!all && !all.piles && !all.channels && own.row !== 'collection' && all.cards.filter(({ title }) => keeps(title)).length >= Math.min(ENOUGH, all.cards.length || ENOUGH);
  /** A row with nothing in it is not there. */
  const has = ({ one, line }: Item) => (line ? !some || holds(line) : (one.row === 'new' ? may.personalisation && (fresh.busy || news.length > 0) : one.row === 'across' ? worth.length > 0 : one.row === 'friends' ? may.social && ((friends.busy && !friends.answer) || shared.length > 0) : worth.length > 1));
  const rows = $derived(visit.items.filter(has));
  /** by hand: how many rows without anything that fits it goes on past before that is all */
  const FAR = 24;
  let grown = 0;
  const many = $derived(rows.length);
  $effect(() => { void many; void keeps; untrack(() => { grown = visit.items.length; }); });
  const more = () => { if (!some || visit.items.length - grown < FAR) void visit.more(); };
  const open = (id: string) => void goto(`/media/${id}`);

  /** Whether the progress row has anything in it. Not known at first. */
  let going: boolean | undefined = $state();
  /** Nothing at all to show: an account that has not started, on a server with nothing on it yet. */
  const bare = $derived(!some && !picked.length && going === false && !fresh.busy && !friends.busy && planned && !news.length && !shared.length && !plan?.collections);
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

{#snippet hero()}
  {#if bare}
    <Hero full titles={[{ id: 'empty', name: 'Nothing here yet', story: 'Play, save or rate something and this page starts to fill.', sky: 'clear' }]}>
      {#snippet actions()}<Button material="clear" icon="search" label="Find something" onclick={() => void bar.show()} />{/snippet}
    </Hero>
  {:else if leads.length}<Hero titles={leads} bind:shown={lead} covered={growing.busy} {actions} />{/if}
{/snippet}

{#key me}
  <Page hero={bare || leads.length ? hero : undefined}>
    {#if !bare && data.screen}
      <Progress {known} {revision} filter={{ type: kind === 'movie' ? 'film' : kind === 'show' ? 'series' : 'all', here }} onclear={set.clear} onfilled={(filled) => (going = filled)} />
      <Lazy label="Rows" gap="section" items={rows} key={({ key }) => key} kind={({ one }) => one.row} heights={visit.heights} onend={more}>{#snippet children({ one, line })}
        {#if line}<Own {line} {known} keeps={some ? keeps : undefined} onretry={() => void visit.retry(line)} />
        {:else if one.row === 'new'}<Section title="New to you" instead={news.length ? undefined : waiting}>{@render cards(news)}</Section>
        {:else if one.row === 'across'}{@render between(worth[0]!)}
        {:else if one.row === 'friends'}<Section title="With friends" instead={shared.length ? undefined : waiting}>{@render cards(shared)}</Section>
        {:else}<Section title="Worth a look" steps>{#each worth.slice(1) as item (item.id)}<Title large title={shownOf(item)} {known} />{/each}</Section>{/if}
      {/snippet}</Lazy>
      {#if visit.coming}<Section title="More" instead={waiting}>{#snippet children()}{/snippet}</Section>{/if}
    {/if}
  </Page>
{/key}
