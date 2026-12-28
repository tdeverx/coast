<!-- The universe's own progress bar, the same as a player's. Play goes on where you are, and dragging the line takes you along the timeline. -->
<script lang="ts">
  import { page } from '$app/state';
  import { Button, Cell, Cells, Divider, Dock, Tracker } from 'coastal';
  import { canOf } from '../card/menu/can';
  import { cardOf } from './shown';
  import { hours, plural } from './lines';
  import { playTitle } from './play';
  import type { Trip } from './trip.svelte';
  import type { Verse } from './verse.svelte';
  let { verse, trip, shown }: { verse: Verse; trip: Trip; shown: boolean } = $props();
  const can = $derived(canOf(page.data)), at = $derived(verse.at(verse.there(trip.look ?? verse.place))), many = $derived(verse.u.strands.length > 1);
  const what = (at: number) => { const one = verse.there(at), shown = cardOf(one); return { id: one.key, name: shown?.name ?? one.name, line: one.season === null ? verse.parts.find(({ list }) => list.includes(one))?.name : shown?.line, art: shown?.wide || undefined, at: `${Math.round(at)} h`, rest: `−${Math.round(verse.length - at)} h` }; };
  /** In the middle of the one before or after what is on the screen. */
  const step = (by: number) => { const one = verse.line[at + by]; return one && (() => { trip.line?.go(one === verse.next ? verse.place : verse.from(one) + hours([one]) / 2); trip.line?.go(); }); };
</script>

{#snippet orders()}<Cells>
  {#if many}
    <Cell label="One line" pressed={!verse.every} onclick={() => verse.lines(false)} />
    <Cell label="Every line" line="Each part of the universe beside the others" pressed={verse.every} onclick={() => verse.lines(true)} />
    <Divider />
  {/if}
  {#each verse.orders as { value, label } (value)}<Cell {label} pressed={verse.choice.value === value} onclick={() => verse.choose(value)} />{/each}
  {#if verse.routes.length}<Divider />{#each verse.routes as { value, label, list } (value)}{@const seen = verse.seen(list)}<Cell {label} line={seen ? `${seen} of ${list.length} seen` : plural(list.length, 'title')} pressed={verse.choice.value === value} onclick={() => verse.choose(value)} />{/each}{/if}
  {#if verse.u.url}<Divider /><Cell icon="external" label="Watch Order" line="Where these orders come from" href={verse.u.url} />{/if}
</Cells>{/snippet}
{#snippet start()}<Button bare icon="play" label={`Play ${verse.next.name}`} disabled={!verse.next.have || !can.play} onclick={() => void playTitle(verse.next)} />{/snippet}
{#snippet end()}<Button bare material="none" icon="history" label="Back to where you are" disabled={!trip.away} onclick={() => trip.line?.back()} /><Button bare material="none" icon="sliders" label={many ? 'Lines and order' : 'Order'} pressed={verse.route || verse.every} opens="menu" menu={orders} />{/snippet}

<Dock at="bottom" wide {shown}><Tracker label={verse.u.name} at={verse.place} length={verse.length} look={trip.look} chapters={verse.chapters} {what} onlook={(to) => trip.line?.go(to)} onback={step(-1)} onnext={step(1)} {start} {end} /></Dock>
