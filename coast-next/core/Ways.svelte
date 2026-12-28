<!--
  The ways to see what someone is at, at the top left: home as For You or what is upcoming, everything else as Discover or as the library. Going from one to the other keeps what it is about.
  Beside it stands what only one of them has: one menu with all the library can be sorted and filtered by, which says what is set, and the way back to now in what is upcoming. Open, the search takes all of it in.
-->
<script lang="ts">
  import { Button, Cell, Divider, Group, Segmented } from '../../coastal';
  import { chosen } from '../../src/next/narrow';
  import { useCore } from './core.svelte';
  let { taken, into }: { taken: boolean; into?: HTMLElement } = $props();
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

<Group gap="gap">
  <Segmented label="How to see it" options={core.written ? core.ways.map(({ value, label }) => ({ value, label })) : core.ways} bare={!core.written} connected={taken} from={into} bind:value={() => core.way ?? '', core.turn} />
  {#if core.isLibrary}<Button icon="sliders" label={core.words || 'Sort and filter'} menu={filters} connected={taken} from={into} />
  {:else if core.at.page === 'guide' && core.away}<Button icon="clock" label="Now" connected={taken} from={into} onclick={() => core.toNow()} />{/if}
</Group>
