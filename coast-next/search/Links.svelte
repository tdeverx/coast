<!-- The way to every page: Watch, Listen, Read and Play, and their pages one step in. -->
<script lang="ts">
  import { Button, Cell } from '../../coastal';
  import { useBar } from './brain/bar.svelte';
  import { worlds } from './brain/library';
  let { taken, into }: {
    /** The search takes it in, and with which glass. */
    taken?: boolean;
    into?: HTMLElement;
  } = $props();
  const bar = useBar();
  // Universes are found by name, and from the titles in them.
  const places = worlds.filter(({ id }) => id !== 'universes');
</script>

{#snippet links()}{#each places as { id, name, icon } (id)}
  {#snippet pages()}{#each bar.pages(id) as page (page.id)}<Cell icon={page.icon} label={page.name} pressed={bar.isHere(page)} onclick={() => page.run!()} />{/each}{/snippet}
  <Cell {icon} label={name} menu={pages} />
{/each}{/snippet}
<Button bare icon="menu" label="Pages" menu={links} connected={taken} from={into} />
