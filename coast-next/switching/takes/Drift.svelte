<!-- Everyone gathers in the middle and makes room for each other, like the people in a party. Point at someone and they grow, take one along and the rest move over. -->
<script lang="ts">
  import { Dock, Edge, Faces, Plane, Stack, Swap, Text } from '../../../coastal';
  import Answer from '../Answer.svelte';
  import type { Picking } from '../picking.svelte';
  let { picking, high }: { picking: Picking; high: number } = $props();
  const says = $derived(picking.line ?? 'Who’s watching?');
</script>

<Edge at="bottom" shade stands={high} />
<Plane><Dock at="center" wide><Stack gap="gap">
  <Stack center><Swap fit what={says}>{#snippet children(says)}<Text as="h1" role="title">{says}</Text>{/snippet}</Swap></Stack>
  <Faces as="drift" whole open people={picking.all} value={picking.hub.me} label="Profiles" asks={picking.asks} bind:front={() => picking.front, picking.look} onopen={() => {}} onpick={picking.pick} />
  <Stack center><Answer {picking} only /></Stack>
</Stack></Dock></Plane>
