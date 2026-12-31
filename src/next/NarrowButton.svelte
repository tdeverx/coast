<!-- All that something can be sorted and filtered by, in one menu behind one button, which says what is set. -->
<script lang="ts">
  import { Button, Cell, Divider } from 'coastal';
  import { changed, chosen, wordsOf, type Narrow } from './narrow';
  let { narrow, label = 'Sort and filter' }: { narrow?: Narrow; label?: string } = $props();
  const settings = $derived(narrow?.settings ?? []), set = $derived(wordsOf(settings));
</script>

{#snippet filters()}
  {#each settings as setting (setting.key)}
    {#snippet choices()}{#each setting.choices as { value, label } (value)}<Cell {label} pressed={setting.value === value} one onclick={() => setting.set(value)} />{/each}{/snippet}
    <Cell icon={setting.icon} label={setting.label} value={chosen(setting).label} menu={choices} />
  {/each}
  {#if narrow?.any}{#if settings.length}<Divider />{/if}<Cell icon="shuffle" label="Shuffle" onclick={narrow.any} />{/if}
  {#if changed(settings).length}<Cell icon="refresh" label="Back to normal" onclick={narrow?.clear} />{/if}
{/snippet}

<Button bare icon="sliders" label={set ? `${label}, now ${set}` : label} pressed={changed(settings).length > 0 || undefined} menu={filters} />
