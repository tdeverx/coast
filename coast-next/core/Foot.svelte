<!--
  The foot. On the left the two ways to see the library: in rows, and all of it as a grid. Going from one to the other keeps what it is about. Rows have nothing else down here, and what is not of the library has nothing at all.
  The library is set in the middle, with a button for each thing it can be set to. One after the other they read as a sentence. What only belongs to one other page stands there too.
-->
<script lang="ts">
  import { Button, Cell, Dock, Group, Segmented, Stack, Swap, screen } from '../../coastal';
  import type { Setting } from '../../src/next/narrow';
  import { useCore } from './core.svelte';
  import { usePlays } from './plays.svelte';
  /** `bar`: the media bar stands in the middle. */
  let { bar = false }: { bar?: boolean } = $props();
  const core = useCore(), plays = usePlays();
  const which = $derived.by(() => { const { page } = core.at; return page === 'library' || page === 'automation' ? page : page === 'guide' && core.away ? page : undefined; });
  const clear = $derived(!core.picks.on && !(screen.phone && core.searching) && !(screen.narrow && core.hub) && !plays.playback.whole);
  const any = () => { const { inGrid } = core; if (inGrid.length) core.openAny(inGrid[Math.floor(Math.random() * inGrid.length)]!.id); };
</script>

{#snippet way()}<Segmented label="How to see it" options={[{ value: 'suggestions', label: 'Suggestions' }, { value: 'library', label: 'Library' }]} bind:value={() => core.way ?? 'suggestions', (to) => core.turn(to as 'library')} />{/snippet}
{#snippet word(setting: Setting, word: string)}
  {#snippet choices()}{#each setting.choices as { value, label } (value)}<Cell {label} pressed={setting.value === value} one onclick={() => setting.set(value)} />{/each}{/snippet}
  <Button label={word} menu={choices} />
{/snippet}
{#snippet middle()}<Swap id={which} what={which}>{#snippet children(which)}
  {#if which === 'automation'}<Stack center gap="nest">{@render core.backstage.hub.below?.()}{@render core.backstage.hub.corner?.()}</Stack>
  {:else}<Stack center><Group>
    {#if which === 'library'}{#each core.words as { setting, word: said } (setting.key)}{@render word(setting, said)}{/each}<Button bare icon="shuffle" label="Shuffle" onclick={any} />
    {:else if which === 'guide'}<Button icon="clock" label="Now" onclick={() => core.toNow()} />{/if}
  </Group></Stack>{/if}
{/snippet}</Swap>{/snippet}

{#if screen.phone}<Dock at="bottom" wide shown={clear && !bar}><Stack gap="nest">{#if which}{@render middle()}{/if}{#if core.way}<Stack across>{@render way()}</Stack>{/if}</Stack></Dock>
{:else}
  <Dock at="left" shown={clear && !!core.way}>{@render way()}</Dock>
  <Dock at="bottom" wide shown={clear && !!which}>{@render middle()}</Dock>
{/if}
