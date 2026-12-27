<!-- Everyone has a slice of the screen, cut from their own page. Pick one and it opens up until it is that page. -->
<script lang="ts">
  import { Dock, Edge, Panes, Plane, screen, Stack, Swap, Text } from '../../../coastal';
  import Answer from '../Answer.svelte';
  import type { Picking } from '../picking.svelte';
  let { picking }: { picking: Picking } = $props();
  const says = $derived(picking.line ?? (screen.phone ? undefined : 'Who’s watching?'));
</script>

<Panes people={picking.all} label="Profiles" picked={picking.asks ?? (picking.open ? undefined : picking.front)} onpick={picking.pick}><Answer {picking} only /></Panes>
<Edge at="top" shade />
<Plane><Dock at="top"><Stack center><Swap fit what={says}>{#snippet children(says)}<Text as="h1" role="title">{says}</Text>{/snippet}</Swap></Stack></Dock></Plane>
