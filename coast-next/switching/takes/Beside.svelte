<!-- The hub asks. The page of whoever is looked at has the screen, with their name on it like a title, and everyone stands where the hub does. -->
<script lang="ts">
  import { Edge, Hero, Lineup, screen, Side, Stack, Swap, Text } from '../../../coastal';
  import Answer from '../Answer.svelte';
  import type { Picking } from '../picking.svelte';
  let { picking }: { picking: Picking } = $props();
  const says = $derived(picking.line ?? 'Who’s watching?');
</script>

{#if !screen.phone}<Hero full titles={[{ id: picking.front, name: picking.person.name, art: picking.person.art, facts: [picking.person.line!] }]} />{/if}
<Edge at="right" shade shown={picking.open} />
<Side open={picking.open} label="Profiles"><Stack gap="section">
  <Swap fit="high" what={says}>{#snippet children(says)}<Text as="h2" role="title">{says}</Text>{/snippet}</Swap>
  <Lineup columns people={picking.all} label="Profiles" asks={picking.asks} onlook={(id) => { if (!picking.asking) picking.look(id); }} onpick={picking.pick} />
  <Stack center><Answer {picking} only /></Stack>
</Stack></Side>
