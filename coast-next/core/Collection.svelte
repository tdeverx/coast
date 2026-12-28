<!-- A collection: its titles in the order to see them, each with its number. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Deck, Hero, Page, Rank, Section } from '../../coastal';
  import Title from '../card/Title.svelte';
  import * as pool from '../row-styles/pool';
  import { useCore } from './core.svelte';
  import { collectionHero } from './heroes';
  import { collectionOf, seenIn } from './media';
  let { id }: { id?: string } = $props();
  const core = useCore(), { name, titles } = $derived(collectionOf(id)), seen = $derived(seenIn(titles.length));
  let row = $state<ReturnType<typeof Section>>();
  $effect(() => { const to = core.look; if (to !== undefined) untrack(() => row?.show(to)); });
</script>

{#snippet actions()}<Button material="clear" icon="play" label={`Play ${titles[seen]?.name ?? 'it'}`} onclick={() => {}} /><Button bare material="none" icon="bookmark" label="Later" onclick={() => {}} />{/snippet}
{#snippet hero()}<Hero {actions} titles={[collectionHero(id)]} />{/snippet}

<Page {hero}>
  <Section title="In order" bind:this={row} steps>{#each titles as title, i (title.id)}<Rank place={i + 1} art={pool.wideOf(title)}><Title title={pool.card(title, [title.year, pool.lengthOf(title)].filter(Boolean).join(', '), i < seen ? { watched: true } : {})} kind={title.kind === 'show' ? 'series' : 'film'} guide caption /></Rank>{/each}</Section>
  <Section title="More collections" foot steps>{#each pool.collections.filter((one) => one.name !== name) as one (one.name)}{@const all = collectionOf(one.name).titles}<Deck name={one.name} line={`${all.length} titles`} arts={all.slice(0, 3).map(pool.tallOf)} onclick={() => core.go({ page: 'collection', id: one.name })} />{/each}</Section>
</Page>
