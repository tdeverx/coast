<!-- For You: what stands on top, what you are in the middle of, and what is worth finding out about. Every piece is from the kit, and every title from Coast. -->
<script lang="ts">
  import { picturesOf } from './pictures';
  import { untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Button, Hero, Page, Section, Waiting, type Featured } from 'coastal';
  import { api } from '#lib/ui/client.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import type { MediaView } from '#lib/ui/types.js';
  import type { PageData } from '../routes/(next)/next/for-you/$types';
  import { Known } from './card/known.svelte';
  import Title from './card/Title.svelte';
  import Marks from './title/Marks.svelte';
  import Progress from './progress/Progress.svelte';
  import { Row } from './rows.svelte';
  import { heroOf, nameOf, shownOf } from './titles';

  let { data }: { data: PageData } = $props();
  const may = $derived(page.data.capabilities), me = $derived(page.data.user?.id ?? '');
  const revision = $derived(contentRevisionKey(page.data, ['tracking', 'social']));
  const known = new Known(() => ({ friends: !!may.social, taste: !!page.data.experimentalCardTasteScores && !!page.data.tastePublication, scope: contentRevisionKey(page.data, ['social']) }));
  $effect(() => known.stop);

  // A few from the library are picked once for a visit: looking at the page again does not shuffle them. Featured ones are always as they are now.
  let picked = $state.raw(untrack(() => data.heroes)), chosen = untrack(() => data.featured);
  $effect(() => { const { heroes, featured } = data; untrack(() => { if (featured || chosen || !picked.length) picked = heroes; chosen = featured; }); });
  let lead = $state(0);
  /** Where each trailer is, once it was asked for. `null`: it has none. */
  let trailers = $state.raw<Record<string, string | null>>({});
  $effect(() => {
    const id = picked[lead]?.id;
    if (!id || !may.playback || untrack(() => id in trailers)) return;
    const going = new AbortController();
    void api<{ url: string | null }>(`media/${id}/trailer`, undefined, 'GET', { signal: going.signal }).then(({ url }) => { trailers = { ...trailers, [id]: url }; }, () => { if (!going.signal.aborted) trailers = { ...trailers, [id]: null }; });
    return () => going.abort();
  });
  const trailerOf = (id: string): Featured['trailer'] => (!may.playback || trailers[id] === null ? undefined : trailers[id] ? { src: trailers[id]! } : { wait: true });
  const leads = $derived(picked.map((item) => heroOf(item, { trailer: trailerOf(item.id) })));

  // Each row is asked for once, with one order for the whole visit.
  const seed = Math.random().toString(36).slice(2);
  type Answer = { items: ShelfItem[] };
  const fresh = new Row<Answer>(), friends = new Row<Answer>(), collections = new Row<Answer>();
  $effect(() => { if (data.screen && may.personalisation) void fresh.load(`experiments/recommendations?${new URLSearchParams({ category: 'screen', available: 'false', page: '1', seed })}`); });
  $effect(() => { revision; if (data.screen && may.social) void friends.load('social/popular?category=screen', true); });
  $effect(() => { if (data.screen) void collections.load(`library?${new URLSearchParams({ surface: 'watch', selection: 'all', kind: 'collection', scope: 'all', page: '1' })}`); });
  $effect(() => () => { fresh.stop(); friends.stop(); collections.stop(); });
  const news = $derived(fresh.answer?.items ?? []), shared = $derived(friends.answer?.items ?? []);
  /** A collection is worth a row from two titles on. */
  const sets = $derived((collections.answer?.items ?? []).filter((item) => item.kind === 'collection'));
  $effect(() => known.show([...news, ...shared].map(({ id }) => id)));

  /** Between the rows: what is worth finding out about and does not already stand on top. */
  const worth = $derived([...news, ...shared].filter((item): item is MediaView => !('href' in item) && !!item.backdrop && !item.watched && (item.kind === 'movie' || item.kind === 'show') && !picked.some(({ id }) => id === item.id))
    .filter((item, at, all) => all.findIndex(({ id }) => id === item.id) === at).slice(0, 5));
  const open = (id: string) => void goto(`/media/${id}`);

  /** Whether the progress row has anything in it. Not known at first. */
  let going: boolean | undefined = $state();
  /** Nothing at all to show: an account that has not started, on a server with nothing on it yet. */
  const bare = $derived(!picked.length && going === false && !fresh.busy && !friends.busy && !collections.busy && !news.length && !shared.length && !sets.length);
</script>

{#snippet actions(it: Featured)}
  {@const item = picked.find(({ id }) => id === it.id)}
  <Button material="clear" icon="info" label="Learn more" onclick={() => open(it.id)} />
  {#if item}<Marks {item} />{/if}
{/snippet}
{#snippet cards(items: ShelfItem[])}{#each items as item (item.id)}<Title title={shownOf(item)} {known} />{/each}{/snippet}
{#snippet waiting()}<Waiting />{/snippet}
{#snippet between(item: MediaView, place: 'across' | 'card')}
  <Hero {place} titles={[heroOf(item)]} onopen={() => open(item.id)}>
    {#snippet actions()}<Button material="clear" icon="info" label="Learn more" onclick={() => open(item.id)} /><Marks {item} />{/snippet}
  </Hero>
{/snippet}

{#snippet hero()}
  {#if bare}
    <Hero full titles={[{ id: 'empty', name: 'Nothing here yet', story: 'Play, save or rate something and this page starts to fill.', sky: 'clear' }]}>
      {#snippet actions()}<Button material="clear" icon="search" label="Find something" href="/discover" />{/snippet}
    </Hero>
  {:else if leads.length}<Hero titles={leads} bind:shown={lead} {actions} />{/if}
{/snippet}

{#key me}
  <Page hero={bare || leads.length ? hero : undefined}>
    {#if !bare && data.screen}
      <Progress {known} {revision} onfilled={(filled) => (going = filled)} />
      {#if may.personalisation && (fresh.busy || news.length)}<Section title="New to you" instead={news.length ? undefined : waiting}>{@render cards(news)}</Section>{/if}
      {#if worth[0]}{@render between(worth[0], 'across')}{/if}
      {#if may.social && (friends.busy && !friends.answer || shared.length)}<Section title="With friends" instead={shared.length ? undefined : waiting}>{@render cards(shared)}</Section>{/if}
      {#if worth.length > 1}<Section title="Worth a look">{#each worth.slice(1) as item (item.id)}{@render between(item, 'card')}{/each}</Section>{/if}
      {#if sets.length}
        <Section title="Collections">
          {#each sets as item (item.id)}
            {@const href = 'href' in item && item.href ? item.href : `/media/${item.id}`}
            <Hero place="card" titles={[{ id: item.id, name: nameOf(item), art: picturesOf(item, true, 'large'), facts: ['Collection', item.captionSubtitle ?? ''].filter(Boolean) }]} onopen={() => void goto(href)}>
              {#snippet actions()}<Button material="clear" icon="collection" label="See all" {href} />{/snippet}
            </Hero>
          {/each}
        </Section>
      {/if}
    {/if}
  </Page>
{/key}
