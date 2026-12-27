<!-- The universe's own progress bar, the same as a player's. Play goes on where you are, and dragging the line takes you along the timeline. -->
<script lang="ts">
  import { Button, Cell, Cells, Divider, Dock, Tracker } from '../../coastal';
  import { trip } from './trip.svelte';
  import { hours, longOf, wide, type Verse } from './universe.svelte';
  let { verse }: { verse: Verse } = $props();
  const length = $derived(longOf(verse.line)), at = $derived(verse.line.indexOf(verse.there(trip.look ?? verse.place)));
  const what = (at: number) => { const one = verse.there(at); return { id: one.id, name: one.name, line: verse.parts.find(({ list }) => list.includes(one))?.name, art: wide(one), at: `${Math.round(at)} h`, rest: `−${Math.round(length - at)} h` }; };
  /** In the middle of the one before or after what is on the screen. */
  const step = (by: number) => { const one = verse.line[at + by]; return one && (() => { trip.line?.go(one === verse.next ? verse.place : verse.from(one) + hours(one) / 2); trip.line?.go(); }); };
</script>

{#snippet orders()}<Cells>
  <Cell label="One line" pressed={!verse.every} onclick={() => verse.lines(false)} />
  <Cell label="Every line" line="Each part of the universe beside the others" pressed={verse.every} onclick={() => verse.lines(true)} />
  <Divider />
  {#each verse.orders as { value, label } (value)}<Cell {label} pressed={verse.order === value} onclick={() => (verse.order = value)} />{/each}
  {#each verse.routes as { value, label, list } (value)}<Cell {label} line={`${verse.done(list)} of ${list.length} seen`} pressed={verse.order === value} onclick={() => (verse.order = value)} />{/each}
</Cells>{/snippet}
{#snippet start()}<Button bare icon="play" label={`Play ${verse.next.name}`} />{/snippet}
{#snippet end()}<Button bare material="none" icon="history" label="Back to where you are" disabled={!trip.away} onclick={() => trip.line?.back()} /><Button bare material="none" icon="sliders" label="Lines and order" pressed={!!verse.route || verse.every} opens="menu" menu={orders} />{/snippet}

<Dock at="bottom" wide><Tracker label={verse.u.name} at={verse.place} {length} look={trip.look} chapters={verse.chapters} {what} onlook={(to) => trip.line?.go(to)} onback={step(-1)} onnext={step(1)} {start} {end} /></Dock>
