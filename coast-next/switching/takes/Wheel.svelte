<!-- A wheel of names. Spin it, and it always lands on someone. The screen behind is already theirs. -->
<script lang="ts">
  import { Dock, Edge, Faces, Plane, Stack, Swap, Text } from '../../../coastal';
  import Answer from '../Answer.svelte';
  import type { Picking } from '../picking.svelte';
  let { picking, high }: { picking: Picking; high: number } = $props();
</script>

<Edge at="bottom" shade stands={high} />
<Plane><Dock at="center" wide><Stack gap="gap">
  <Faces as="wheel" whole open people={picking.all} value={picking.hub.me} label="Profiles" bind:front={() => picking.front, picking.look} onopen={() => {}} onpick={picking.pick} />
  <Stack center><Swap fit what={picking.wrong ? 'Wrong PIN, try again' : undefined}>{#snippet children(says)}<Text>{says}</Text>{/snippet}</Swap><Answer {picking} /></Stack>
</Stack></Dock></Plane>
