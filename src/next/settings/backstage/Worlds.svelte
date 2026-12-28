<!-- Which worlds there are for everyone here. One that is off is nowhere: not in the menu, not in search, not in a row, and without a page. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Empty, Field, Stack, Switch, Waiting } from 'coastal';
  import { hereOf, named } from './worlds';
  import { Worlds } from './choosing.svelte';
  const worlds = new Worlds();
  let words = $state('');
  const some = $derived(named(worlds.all, words));
  $effect(() => untrack(() => void worlds.load()));
  // The first time Coast takes a while to read them all, so it is looked at again as they come in.
  $effect(() => { if (worlds.stage !== 'ready' || !worlds.reading) return; const timer = setInterval(() => { if (!document.hidden) void worlds.load(); }, 10_000); return () => clearInterval(timer); });
</script>

{#if worlds.stage === 'loading'}<Waiting as="tiles" />
{:else if worlds.stage === 'failed'}<Empty sky="fog" title="The worlds can’t be reached" line="Coast did not answer. Try again in a moment."><Button material="clear" icon="refresh" label="Try again" onclick={worlds.load} /></Empty>
{:else if !worlds.all.length}<Empty title="Still being read" line="Watch Order has many of them. They come in here one by one." />
{:else}
  <Stack>
    <Cells label="Find one"><Cell icon="search" label="Find" value={words.trim() ? String(some.length) : undefined}><Field first kind="search" placeholder="A name" bind:value={words} /></Cell></Cells>
    {#if some.length}
      <Cells label="Worlds">{#each some as { id, name, on, ...one } (id)}<Cell icon="orbit" label={name} line={hereOf(one)}><Switch label={name} bind:on={() => on, (to) => void worlds.set(id, to)} /></Cell>{/each}</Cells>
    {:else}<Empty title="Nothing found" />{/if}
  </Stack>
{/if}
