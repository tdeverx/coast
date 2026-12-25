<!-- The way to every page: Watch, Listen, Read and Play, and their pages one step in. -->
<script lang="ts">
  import { Cell, Fold, Stack, Swap } from '../../coastal';
  import { useBar } from './brain/bar.svelte';
  import { worlds } from './brain/library';
  let { back = true, taken, into: glass }: {
    /** The way back stands beside it, once there is one. */
    back?: boolean;
    /** The search takes it in, and with which glass. */
    taken?: boolean;
    into?: HTMLElement;
  } = $props();
  const bar = useBar();
  // Universes are found by name, and from the titles in them.
  const places = worlds.filter(({ id }) => id !== 'universes');
  let into: string | undefined = $state();
  // It opens on all of them, like every menu.
  $effect.pre(() => { if (bar.paged) into = undefined; });
  const place = $derived(places.find(({ id }) => id === into));
</script>

<Fold icon="menu" label="Pages" bind:open={bar.paged} before={back ? bar.before : undefined} onreturn={bar.return} onback={into ? () => (into = undefined) : undefined} {taken} into={glass}>{#snippet children(leave)}<Swap id={into ?? 'places'} what={{ place }}>{#snippet children({ place })}<Stack gap="tight">
  {#if place}
    <Cell icon="left" label={place.name} onclick={() => (into = undefined)} />
    {#each bar.pages(place.id) as page (page.id)}<Cell icon={page.icon} label={page.name} pressed={bar.isHere(page)} onclick={() => { leave(); page.run!(); }} />{/each}
  {:else}{#each places as { id, name, icon } (id)}<Cell {icon} label={name} opens onclick={() => (into = id)} />{/each}{/if}
</Stack>{/snippet}</Swap>{/snippet}</Fold>
