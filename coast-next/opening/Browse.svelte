<!-- For You as it is, with one difference: what a press on a title does is up to the way that is picked. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Hero, Page, Section, Swap, Unfolds, type Featured } from '../../coastal';
  import { from } from '../for-you/media';
  import Progress from '../progress/Progress.svelte';
  import { goingOf, unseen } from '../progress/titles';
  import { useBar } from '../search/brain/bar.svelte';
  import { featured, heroOf, made, title as known, type Title } from '../search/brain/library';
  import { pageOf } from '../title/library';
  import Marks from '../title/Marks.svelte';
  import type { Pick } from '../title/play';
  import Poster from '../title/Poster.svelte';
  import Doings from './Doings.svelte';
  import { titleOf, type Going, type Layer, type Step } from './going.svelte';
  import { leadOf } from './leads';
  import Rest from './Rest.svelte';
  let { going, covered, onplay }: { going: Going; covered: boolean; onplay: (title: Title, pick?: Pick, start?: boolean) => void } = $props();
  const bar = useBar(), under = $derived(going.in('under')), top = $derived(going.in('top')), own = $derived(top?.steps.at(-1));
  const fresh = made.filter(({ id, medium }) => unseen[id] && medium === 'watch' && pageOf(id)), titles = from(1);
  const rows = [
    { name: 'New to you', list: fresh.filter((title) => goingOf(title).type === 'film') },
    { name: 'With friends', list: fresh.filter((title) => goingOf(title).type === 'series') },
    { name: 'From your library', list: titles.map(({ id }) => titleOf(id)) },
  ];
  const worth = made.filter(({ id, large, medium }) => medium === 'watch' && large && pageOf(id) && !featured.some((one) => one.id === id)).slice(0, 4);
  const leads = featured.filter(({ id }) => pageOf(id)).map((item) => heroOf(titleOf(item.id), { note: item.why }));
  let lead = $state(0), page = $state<Page>();
  const save = (id: string) => { bar.later = bar.later.includes(id) ? bar.later.filter((one) => one !== id) : [...bar.later, id]; };
  const open = (id: string, name: string, row: string[], widens = false) => going.go(id, { name, row, afresh: true, widens });
  const wide = $derived(going.wide(false));
  // Something to go to for whoever did not press anything yet: the first show there.
  const first = rows.at(-1)!.list.find(({ id }) => pageOf(id)?.page.seasons?.length);
  untrack(() => { if (first) going.last ??= { id: first.id, row: rows.at(-1)!.list.map(({ id }) => id), name: rows.at(-1)!.name }; });
  // The top shows it: the page goes up to that, and back down once it is closed.
  let down = 0;
  $effect(() => { if (own) { const was = document.scrollingElement!.scrollTop; if (was > innerHeight / 2 && !own.episode) down = was; page?.top(); return; } if (down) { page?.top(down); down = 0; } });
</script>

{#snippet actions(it: Featured)}
  {#if own}<Doings step={own} {going} shut {onplay} />
  {:else if known(it.id)}
    <Button material="clear" icon="info" label="Learn more" onclick={() => open(it.id, 'Featured', leads.map(({ id }) => id))} />
    <Marks title={titleOf(it.id)} saved={bar.later.includes(it.id)} onplay={(start) => onplay(titleOf(it.id), undefined, start)} onsave={() => save(it.id)} />
  {/if}
{/snippet}
{#snippet hero()}<Hero titles={own ? [leadOf(own)] : leads} bind:shown={() => (own ? 0 : lead), (now) => { if (!own) lead = now; }} {covered} {actions} />{/snippet}

<!-- The large one that opens under a row, with the first of its own rows on the same picture. -->
{#snippet unfolded(step: Step, here: boolean)}
  {#snippet does()}<Doings {step} {going} shut {onplay} />{/snippet}
  {#snippet first()}<Rest {step} {going} brief {onplay} />{/snippet}
  <Hero place="across" titles={[leadOf(step)]} covered={!here} actions={does} row={first} />
{/snippet}
{#snippet opened(layer: Layer, here: boolean)}{@render unfolded(layer.steps.at(-1)!, here)}{/snippet}

<!-- A press can open one up where it stands, and then it is a large one until another is pressed. -->
{#snippet posters(name: string, list: Title[], large = false)}
  {#each list as title (title.id)}
    {#snippet card(large: boolean)}<Poster {title} {large} saved={bar.later.includes(title.id)} onopen={(id) => open(id, name, list.map((one) => one.id), true)} onplay={(title, start) => onplay(title, undefined, start)} onsave={save} />{/snippet}
    {#if going.way.as === 'row' && !large}<Swap fit what={wide?.id === title.id && wide.name === name ? 'wide' : 'small'}>{#snippet children(now)}{@render card(now === 'wide')}{/snippet}</Swap>{:else}{@render card(large)}{/if}
  {/each}
{/snippet}
{#snippet progress()}<Progress {titles} saved={(id) => bar.later.includes(id)} onopen={(id) => open(id, 'Progress', titles.map((title) => title.id))} onplay={(id, start) => onplay(titleOf(id), undefined, start)} onsave={save} />{/snippet}

<Page {hero} aside={!!going.in('side')} bind:this={page}>
  {#if own}<Rest step={own} {going} brief {onplay} />{/if}
  {@render folds('Progress', progress)}
  {#each rows as { name, list }, i (name)}
    {#snippet row()}<Section title={name} open={wide?.name === name ? list.findIndex(({ id }) => id === wide.id) : undefined}>{@render posters(name, list)}</Section>{/snippet}
    {@render folds(name, row)}
    {#if i === 1 && worth.length}
      {#snippet large()}<Section title="Worth a look">{@render posters('Worth a look', worth, true)}</Section>{/snippet}
      {@render folds('Worth a look', large)}
    {/if}
  {/each}
</Page>

{#snippet folds(name: string, row: import('svelte').Snippet)}
  {@const step = under?.steps[0]?.name === name ? under.steps.at(-1) : undefined}
  <Unfolds id={step?.id} what={step && under} {row}>{#snippet children(layer, here)}{@render opened(layer, here)}{/snippet}</Unfolds>
{/snippet}
