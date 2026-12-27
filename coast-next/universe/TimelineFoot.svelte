<!-- The universe's own progress bar. It is lit up to where you are, the dot is what is on the screen, and dragging it takes you along the timeline. -->
<script lang="ts">
  import { Tracker, Button, Cell, Cells, Dock } from '../../coastal';
  import { trip } from './Timeline.svelte';
  import { longOf, wide, type Verse } from './universe.svelte';
  let { verse }: { verse: Verse } = $props();
  const length = $derived(longOf(verse.line));
  const seen = $derived(longOf(verse.line.filter(({ id }) => verse.seen.has(id))));
</script>

{#snippet orders()}<Cells>
  {#each verse.orders as { value, label } (value)}<Cell {label} pressed={verse.order === value} onclick={() => (verse.order = value)} />{/each}
  {#each verse.routes as { value, label, list } (value)}<Cell {label} line={`${verse.done(list)} of ${list.length} seen`} pressed={verse.order === value} onclick={() => (verse.order = value)} />{/each}
</Cells>{/snippet}
{#snippet start()}<Button bare material="none" icon="history" label="Back to where you are" disabled={!trip.away} onclick={() => trip.line?.back()} />{/snippet}
{#snippet end()}<Button bare material="none" icon="sliders" label="Order" pressed={!!verse.route} opens="menu" menu={orders} />{/snippet}

<Dock at="bottom" wide><Tracker label={verse.u.name} at={verse.place} {length} look={trip.look} chapters={verse.chapters} note={`${Math.round(seen)} of ${Math.round(length)} h`}
  says={(at) => verse.there(at).name} glimpse={(at) => { const one = verse.there(at); return { art: wide(one), name: one.name, line: verse.when(one) }; }} onlook={(to) => trip.line?.go(to)} {start} {end} /></Dock>
