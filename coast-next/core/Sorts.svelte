<!-- All the library can be sorted and filtered by, in one menu. It stands in the search, before what closes it, and the search says what is set. -->
<script lang="ts">
  import { Button, Cell, Divider } from '../../coastal';
  import { chosen } from '../../src/next/narrow';
  import { useCore } from './core.svelte';
  const core = useCore();
  const any = () => { const { inGrid } = core; if (inGrid.length) core.openAny(inGrid[Math.floor(Math.random() * inGrid.length)]!.id); };
</script>

{#snippet filters()}
  {#each core.filters as setting (setting.key)}
    {#snippet choices()}{#each setting.choices as { value, label } (value)}<Cell {label} pressed={setting.value === value} one onclick={() => setting.set(value)} />{/each}{/snippet}
    <Cell icon={setting.icon} label={setting.label} value={chosen(setting).label} menu={choices} />
  {/each}
  {#if core.filters.length}<Divider />{/if}<Cell icon="shuffle" label="Shuffle" onclick={any} />
  {#if core.set}<Cell icon="refresh" label="Back to normal" onclick={() => core.clear()} />{/if}
{/snippet}

<Button bare icon="sliders" label={core.narrowed ? `Sort and filter, now ${core.narrowed}` : 'Sort and filter'} pressed={core.set || undefined} menu={filters} />
