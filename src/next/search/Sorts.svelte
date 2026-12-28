<!-- All the library can be sorted and filtered by, in one menu. It stands in the search, before what closes it, and the search says what is set. -->
<script lang="ts">
  import { Button, Cell, Divider } from 'coastal';
  import { changed, chosen } from '../narrow';
  import { useBar } from './bar.svelte';
  const bar = useBar(), narrow = $derived(bar.narrow), settings = $derived(narrow?.settings ?? []);
</script>

{#snippet filters()}
  {#each settings as setting (setting.key)}
    {#snippet choices()}{#each setting.choices as { value, label } (value)}<Cell {label} pressed={setting.value === value} one onclick={() => setting.set(value)} />{/each}{/snippet}
    <Cell icon={setting.icon} label={setting.label} value={chosen(setting).label} menu={choices} />
  {/each}
  {#if narrow?.any}{#if settings.length}<Divider />{/if}<Cell icon="shuffle" label="Shuffle" onclick={narrow.any} />{/if}
  {#if changed(settings).length}<Cell icon="refresh" label="Back to normal" onclick={narrow?.clear} />{/if}
{/snippet}

<Button bare icon="sliders" label={bar.set ? `Sort and filter, now ${bar.set}` : 'Sort and filter'} pressed={changed(settings).length > 0 || undefined} menu={filters} />
