<!--
  The foot. On the left the two ways to see what someone is at: home as For You or as the guide, and the library in rows or as the grid. Going from one to the other keeps what it is about.
  Beside it stands what only one of them has: one menu with all the library can be sorted and filtered by, which says what is set, and the way back to now in the guide. Rows have nothing else down here.
-->
<script lang="ts">
  import { Button, Cell, Divider, Dock, Group, Segmented, Stack, screen } from '../../coastal';
  import { chosen } from '../../src/next/narrow';
  import { useCore } from './core.svelte';
  import { usePlays } from './plays.svelte';
  /** `bar`: the media bar stands in the middle. */
  let { bar = false }: { bar?: boolean } = $props();
  const core = useCore(), plays = usePlays();
  const clear = $derived(!core.menu && !core.picks.on && !(screen.phone && core.searching) && !(screen.narrow && core.hub) && !plays.playback.whole);
  const any = () => { const { inGrid } = core; if (inGrid.length) core.openAny(inGrid[Math.floor(Math.random() * inGrid.length)]!.id); };
</script>

{#snippet way()}<Segmented label="How to see it" options={core.ways} bind:value={() => core.way ?? '', core.turn} />{/snippet}
{#snippet filters()}
  {#each core.filters as setting (setting.key)}
    {#snippet choices()}{#each setting.choices as { value, label } (value)}<Cell {label} pressed={setting.value === value} one onclick={() => setting.set(value)} />{/each}{/snippet}
    <Cell icon={setting.icon} label={setting.label} value={chosen(setting).label} menu={choices} />
  {/each}
  {#if core.filters.length}<Divider />{/if}<Cell icon="shuffle" label="Shuffle" onclick={any} />
  {#if core.set}<Cell icon="refresh" label="Back to normal" onclick={() => core.clear()} />{/if}
{/snippet}
{#snippet left()}<Group>{@render way()}{#if core.isLibrary}<Button icon="sliders" label={core.words || 'Sort and filter'} menu={filters} />{:else if core.at.page === 'guide' && core.away}<Button icon="clock" label="Now" onclick={() => core.toNow()} />{/if}</Group>{/snippet}
{#snippet middle()}<Stack center gap="nest">{@render core.backstage.hub.below?.()}{@render core.backstage.hub.corner?.()}</Stack>{/snippet}

{#if screen.phone}<Dock at="bottom" wide shown={clear && !bar}><Stack gap="nest">{#if core.at.page === 'automation'}{@render middle()}{/if}{#if core.ways.length}<Stack across>{@render left()}</Stack>{/if}</Stack></Dock>
{:else}
  <Dock at="left" shown={clear && !!core.ways.length}>{@render left()}</Dock>
  <Dock at="bottom" wide shown={clear && core.at.page === 'automation'}>{@render middle()}</Dock>
{/if}
