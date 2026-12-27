<!-- 6. Every part of the universe on a line of its own through the same years. Where two of them meet, one line goes over to the other. -->
<script lang="ts">
  import { Lanes, Page, type Lane, type Meeting } from '../../coastal';
  import Titled from './Titled.svelte';
  import type { Verse } from './universe.svelte';
  let { verse }: { verse: Verse } = $props();
  const all = $derived(new Map(verse.u.titles.map((title) => [title.id, title])));
  const lanes = $derived<Lane[]>(verse.u.strands.map(({ id, name, hue }) => ({ id, name, colour: hue, items: verse.u.titles.filter(({ strand }) => strand === id).map((title) => title.id) })).filter(({ items }) => items.length));
  const meetings = $derived<Meeting[]>(verse.u.titles.flatMap((title) => title.touches.flatMap((id) => { const lane = lanes.find((one) => one.id === id && one.id !== title.strand), from = lane?.items.findLast((one) => all.get(one)!.out < title.out); return lane && from ? [{ from, to: title.id, colour: lane.colour }] : []; })));
  const next = $derived(verse.u.titles.find((title) => title === verse.next));
</script>

<Page><Lanes label={verse.u.name} {lanes} order={verse.u.titles.map(({ id }) => id)} {meetings} at={next?.id} picked={verse.strand}>{#snippet children(id)}{@const title = all.get(id)!}<Titled {verse} {title} bare aside={verse.strand ? title.strand !== verse.strand : !verse.seen.has(id)} />{/snippet}</Lanes></Page>
