<!-- How the page is sorted and what of it shows: an icon beside the menu that turns into a line for each of these, and each of those a step in. On a page without any it flows into the search. -->
<script lang="ts">
  import { Cell, Divider, Fold, Stack, Swap } from 'coastal';
  import { changed, chosen, wordsOf, type Setting } from '../narrow';
  import { useBar } from './bar.svelte';
  let { taken, into }: {
    /** The search takes it in, and with which glass. */
    taken?: boolean;
    into?: HTMLElement;
  } = $props();
  const bar = useBar(), narrow = $derived(bar.narrow?.()), settings = $derived(narrow?.settings ?? []), words = $derived(wordsOf(settings));
  let at = $state<string>();
  const one = $derived(settings.find(({ key }) => key === at));
  $effect.pre(() => { if (bar.narrowed) at = undefined; });
  $effect(() => { if (!narrow) bar.narrowed = false; });
</script>

<Fold icon="sliders" label={words ? `Sort and filter: ${words}` : 'Sort and filter'} pressed={!!changed(settings).length} bind:open={bar.narrowed} onback={one ? () => (at = undefined) : undefined} taken={taken || !narrow} {into}>{#snippet children()}
  <Swap id={one?.key ?? 'all'} what={{ one }}>{#snippet children({ one }: { one?: Setting })}<Stack gap="tight">
    {#if one}
      <Cell icon="left" label={one.label} onclick={() => (at = undefined)} />
      {#each one.choices as { value, label } (value)}<Cell {label} pressed={one.value === value} onclick={() => { one.set(value); at = undefined; }} />{/each}
    {:else}
      {#each settings as setting (setting.key)}<Cell icon={setting.icon} label={setting.label} value={chosen(setting).label} opens onclick={() => (at = setting.key)} />{/each}
      {#if changed(settings).length}<Divider /><Cell icon="refresh" label="Back to normal" onclick={narrow?.clear} />{/if}
    {/if}
  </Stack>{/snippet}</Swap>
{/snippet}</Fold>
