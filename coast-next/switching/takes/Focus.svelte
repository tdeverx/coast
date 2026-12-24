<!-- Closest to today: everyone in one row. Point at someone and their picture comes up. Press, and they step to the middle. -->
<script lang="ts">
  import { Dock, Edge, Lineup, Plane, Stack, Swap, Text } from '../../../coastal';
  import Answer from '../Answer.svelte';
  import type { Picking } from '../picking.svelte';
  let { picking, high }: { picking: Picking; high: number } = $props();
  const says = $derived(picking.line ?? 'Who’s watching?');
</script>

<Edge at="bottom" shade stands={high} />
<Plane><Dock at="center" wide><Stack center gap="section">
  <Swap fit what={says}>{#snippet children(says)}<Text as="h1" role="title">{says}</Text>{/snippet}</Swap>
  <Lineup people={picking.all} label="Profiles" asks={picking.asks} onlook={(id) => { if (!picking.asking) picking.look(id); }} onpick={picking.pick} />
  <Answer {picking} only />
</Stack></Dock></Plane>
