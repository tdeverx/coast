<!--
  The foot is the same everywhere. On the left the two ways to see things: For You, in rows, and the Library, all of it as a grid. Going from one to the other keeps what it is about.
  In the middle a sentence says what that is, and every word of it can be another. What only belongs to one page stands there too.
-->
<script lang="ts">
  import { Button, Cell, Divider, Dock, Group, Segmented, Stack, Surface, Swap, screen } from '../../coastal';
  import { changed, chosen, type Setting } from '../../src/next/narrow';
  import { useCore } from './core.svelte';
  import { usePlays } from './plays.svelte';
  /** `bar`: the media bar stands in the middle. */
  let { bar = false }: { bar?: boolean } = $props();
  const core = useCore(), plays = usePlays();
  const which = $derived.by(() => {
    const { page } = core.at;
    if (core.isFeed || page === 'guide') return 'feed';
    if (core.isLibrary || page === 'genre') return 'sentence';
    return page === 'lists' || page === 'automation' ? page : undefined;
  });
  const clear = $derived(!core.picks.on && !(screen.phone && core.searching) && !(screen.narrow && core.hub) && !plays.playback.whole);
  const ways = [{ value: 'for-you', label: 'For You', icon: 'home' as const }, { value: 'library', label: 'Library', icon: 'library' as const }];
  /** On a phone there is room for what it is and what of it, and the rest is behind the filter. */
  const words = $derived(which !== 'sentence' ? core.settings : screen.phone && core.spoken.length > 2 ? core.spoken.filter((one) => one.key !== 'order').slice(0, 2) : core.spoken), rest = $derived(core.settings.filter((one) => !words.includes(one)));
  const any = () => { const { inGrid } = core; if (inGrid.length) core.openAny(inGrid[Math.floor(Math.random() * inGrid.length)]!.id); };
</script>

{#snippet choicesOf(setting: Setting)}{#each setting.choices as { value, label } (value)}<Cell {label} pressed={setting.value === value} one onclick={() => setting.set(value)} />{/each}{/snippet}
{#snippet word(setting: Setting)}
  {@const { short, label } = chosen(setting)}
  {#snippet choices()}{@render choicesOf(setting)}{/snippet}
  <Button material="none" label={short ?? label} menu={choices} />
{/snippet}
{#snippet more()}
  {#each rest as setting (setting.key)}{#snippet choices()}{@render choicesOf(setting)}{/snippet}<Cell icon={setting.icon} label={setting.label} value={chosen(setting).label} menu={choices} />{/each}
  {#if changed(core.settings).length}<Divider /><Cell icon="refresh" label="Back to everything" onclick={() => core.clear()} />{/if}
{/snippet}
{#snippet sentence()}<Surface material="glass" shape="round" fit>{#each words as setting (setting.key)}{@render word(setting)}{/each}</Surface>{/snippet}
{#snippet way()}<Segmented label="How to see it" options={ways} bind:value={() => core.way, (to) => core.turn(to as 'library')} />{/snippet}
{#snippet middle()}<Swap id={which} what={which}>{#snippet children(which)}
  {#if which === 'automation'}<Stack center gap="nest">{@render core.backstage.hub.below?.()}{@render core.backstage.hub.corner?.()}</Stack>
  {:else}<Stack center><Group>
    {#if which === 'feed'}{@render sentence()}<Segmented label="What it is about" options={[{ value: 'for-you', label: 'Picks' }, { value: 'discover', label: 'Discover' }, { value: 'later', label: 'Later' }, { value: 'guide', label: 'Guide' }]} bind:value={() => core.at.page, (to) => core.focus(to as 'guide')} />{#if core.at.page === 'guide' && core.away}<Button icon="clock" label="Now" onclick={() => core.toNow()} />{/if}
    {:else if which === 'sentence'}{@render sentence()}{#if rest.length}<Button bare={screen.phone} icon="sliders" label="Filter" menu={more} />{/if}{#if core.isLibrary}<Button bare={screen.phone} icon="shuffle" label="Shuffle" onclick={any} />{/if}
    {:else if which === 'lists'}<Button icon="plus" label="New list" onclick={() => {}} />{/if}
  </Group></Stack>{/if}
{/snippet}</Swap>{/snippet}

{#if screen.phone}<Dock at="bottom" wide shown={clear && !bar}><Stack gap="nest">{#if which}{@render middle()}{/if}<Stack across>{@render way()}</Stack></Stack></Dock>
{:else}
  <Dock at="left" shown={clear}>{@render way()}</Dock>
  <Dock at="bottom" wide shown={clear && !!which}>{@render middle()}</Dock>
{/if}
