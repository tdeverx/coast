<!-- The bar on a page, to try it. This file only says what goes in which layer. -->
<script lang="ts">
  import { people } from '../hub/people';
  import { Dock, Edge, Frame, Icon, Pill as Corner, Side, Stack, Surface, Text, screen } from '../../coastal';
  import { Bar, provideBar } from './brain/bar.svelte';
  import { iconOf } from './brain/library';
  import Links from './Links.svelte';
  import SearchBar from './SearchBar.svelte';
  import Place from './Place.svelte';

  const bar = new Bar();
  provideBar(bar);
  let hub = $state(false), wide = $state(0);
  $effect(() => { if (bar.open) hub = false; });
</script>

<svelte:window onkeydown={(event) => { bar.shortcut(event); if (event.key === 'Escape') hub = false; }} />

{#snippet content()}<Place at={bar.at} later={bar.later} from={() => undefined} onplace={() => {}} onlater={(id) => (bar.later = bar.later.includes(id) ? bar.later.filter((one) => one !== id) : [...bar.later, id])} />{/snippet}
{#snippet pill()}<Corner you={{ name: people[0].name, art: people[0].face }} label="Your hub" pressed={hub} onclick={() => (hub = !hub)} bind:width={wide} shown={!(screen.phone && bar.open)} />{/snippet}
{#snippet search()}<Dock at="top" over={bar.paged} whole={screen.phone && bar.open} leave={wide}>{#snippet start()}<Links />{/snippet}{#snippet beside(room)}<SearchBar {room} />{/snippet}</Dock>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={hub} />{/snippet}
{#snippet side()}<Side label="Your hub" open={hub} onclose={() => (hub = false)}><Stack>{#each { length: 14 }, row (row)}<Surface size="row" />{/each}</Stack></Side>{/snippet}
{#snippet player()}<Dock at="bottom" wide><Surface material="glass" size="row"><Icon name={iconOf[bar.playing!.medium]} /><Text>{bar.playing!.name}</Text></Surface></Dock>{/snippet}

<Frame {content} bar={search} {blur} hub={side} {pill} player={bar.playing ? player : undefined} />
