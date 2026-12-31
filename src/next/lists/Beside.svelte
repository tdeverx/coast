<!-- A list in the sidebar: what it is called, how its page shows it, and what is in it. What goes in is pressed on the page beside it. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Button, Cell, Cells, Divider, Empty, Field, Segmented, Stack, Switch, Text, Waiting, screen } from 'coastal';
  import Trouble from '../Trouble.svelte';
  import type { ListLayout } from '#lib/list-pages.js';
  import { asker } from '../ask.svelte';
  import { shownOf } from '../titles';
  import { making, type Entry } from './making.svelte';
  import { titles } from './words';
  /** by hand: how many of a long list stand here at once */
  const PART = 60;
  let shown = $state(PART);
  const layouts: { value: ListLayout; label: string }[] = [{ value: 'letters', label: 'A to Z' }, { value: 'ranked', label: 'Ranked' }];
  const there = $derived(new Set(making.entries.slice(0, shown).map(({ id }) => id)));
  // Only what was in it before has no picture yet.
  $effect(() => { if (making.id) making.cards.want(making.entries.filter(({ id, art }) => !art && there.has(id)).map(({ id }) => id)); });
  const artOf = ({ id, art }: Entry) => { if (art) return art; const item = making.cards.at(id), title = item && shownOf(item); return title?.wide || title?.tall || undefined; };
  const make = async () => { const id = await making.make(); if (id) void goto(`/lists?view=${id}`); };
  const remove = () => { const { id, name } = making; asker.now = { title: `Delete ${name}?`, message: 'The titles in it stay in Coast. Only the list goes, and that can’t be undone.', yes: 'Delete', danger: true, run: () => void making.remove().then((gone) => { if (gone && page.url.searchParams.get('view') === id) void goto('/lists?view=all'); }) }; };
</script>

{#snippet title(entry: Entry, at?: number)}
  {#snippet more()}
    {@const { at, of } = making.among(entry)}
    {#if making.layout !== 'letters'}
      <Cell label="To the top" keeps disabled={at < 1} onclick={() => making.move(entry, 0)} />
      <Cell label="One up" keeps disabled={at < 1} onclick={() => making.move(entry, at - 1)} />
      <Cell label="One down" keeps disabled={at >= of - 1} onclick={() => making.move(entry, at + 1)} />
      <Cell label="To the end" keeps disabled={at >= of - 1} onclick={() => making.move(entry, of - 1)} />
      <Divider />
    {/if}
    <Cell icon="minusCircle" label="Take it out" onclick={() => making.take(entry.id)} />
  {/snippet}
  <Cell art={artOf(entry)} label={entry.name} line={entry.line}>
    {#if at !== undefined}<Text quiet counts>{at}</Text>{/if}
    {#if making.layout === 'letters'}<Button bare material="none" icon="close" label={`Take ${entry.name} out`} onclick={() => making.take(entry.id)} />{:else}<Button bare material="none" icon="more" label={`Move ${entry.name}`} menu={more} />{/if}
  </Cell>
{/snippet}

{#if making.failed}<Trouble what="This list" onretry={() => void making.read()} />
{:else if making.loading}<Waiting as="tiles" />
{:else}<Stack>
  <Cells label="Its name"><Cell icon="uppercase" label="Name"><Field placeholder="Something nice" bind:value={making.name} length={120} first={!making.id} ondone={(to) => making.called(to)} /></Cell><Cell icon="chat" label="About"><Field kind="lines" placeholder="What it is about" bind:value={making.story} length={2000} ondone={(to) => making.says(to)} /></Cell></Cells>
  <Segmented label="How its page shows it" options={layouts} value={making.layout} onchange={(to) => making.shows(to as ListLayout)} />
  {#if !making.id}<Cells message="Whatever plays goes on with the next one."><Cell icon="autoplay" label="Plays in its order"><Switch label="Plays in its order" bind:on={making.playlist} /></Cell></Cells>{/if}
  {#if screen.narrow}<Cells label="Choose"><Cell icon="plus" label="Choose titles" opens onclick={making.choose} /></Cells>{/if}

  {#if making.entries.length}
    <Cells title={titles(making.entries.length)}>{#each making.entries.slice(0, shown) as entry, i (entry.id)}{@render title(entry, making.layout === 'ranked' ? i + 1 : undefined)}{/each}</Cells>
  {/if}
  {#if making.entries.length > shown}<Cells label="More"><Cell icon="down" label="Show more" value={String(making.entries.length - shown)} onclick={() => (shown += PART)} /></Cells>{/if}
  {#if !making.entries.length}<Empty caption sky="clear" title="Nothing in it yet" line={screen.narrow ? 'Choose what belongs in it.' : 'Press what belongs in it.'} />{/if}

  {#if making.id}<Cells label="Delete"><Cell icon="trash" label="Delete this list" danger opens onclick={remove} /></Cells>
  {:else}<Button tinted icon="check" label="Make this list" disabled={!making.name.trim()} busy={making.busy} onclick={make} />{/if}
</Stack>{/if}
