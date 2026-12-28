<!-- The ways through a world: one line or every one of them, and in which order. The menu of a button on its bar. -->
<script lang="ts">
  import { Cell, Cells, Divider } from 'coastal';
  import { plural } from './lines';
  import type { Verse } from './verse.svelte';
  let { verse }: { verse: Verse } = $props();
</script>

<Cells>
  {#if verse.u.strands.length > 1}
    <Cell label="One line" pressed={!verse.every} onclick={() => verse.lines(false)} />
    <Cell label="Every line" line="Each part of the world beside the others" pressed={verse.every} onclick={() => verse.lines(true)} />
    <Divider />
  {/if}
  {#each verse.orders as { value, label } (value)}<Cell {label} pressed={verse.choice.value === value} onclick={() => verse.choose(value)} />{/each}
  {#if verse.routes.length}<Divider />{#each verse.routes as { value, label, list } (value)}{@const seen = verse.seen(list)}<Cell {label} line={seen ? `${seen} of ${list.length} seen` : plural(list.length, 'title')} pressed={verse.choice.value === value} onclick={() => verse.choose(value)} />{/each}{/if}
  {#if verse.u.url}<Divider /><Cell icon="external" label="Watch Order" line="Where these orders come from" href={verse.u.url} />{/if}
</Cells>
