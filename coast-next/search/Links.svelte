<!-- The way to every page: Watch, Listen, Read and Play, and their pages one step in. -->
<script lang="ts">
  import { Cell, Stack, Swap } from '../../coastal';
  import { useBar } from './brain/bar.svelte';
  import { worlds } from './brain/library';
  let { leave }: { leave: () => void } = $props();
  const bar = useBar();
  // Universes are found by name, and from the titles in them.
  const places = worlds.filter(({ id }) => id !== 'universes');
  let into: string | undefined = $state();
  const place = $derived(places.find(({ id }) => id === into));
</script>

<Swap id={into ?? 'places'} what={{ place }}>{#snippet children({ place })}<Stack gap="tight">
  {#if place}
    <Cell icon="left" label={place.name} onclick={() => (into = undefined)} />
    {#each bar.pages(place.id) as page (page.id)}<Cell icon={page.icon} label={page.name} pressed={bar.isHere(page)} onclick={() => { leave(); page.run!(); }} />{/each}
  {:else}{#each places as { id, name, icon } (id)}<Cell {icon} label={name} opens onclick={() => (into = id)} />{/each}{/if}
</Stack>{/snippet}</Swap>
