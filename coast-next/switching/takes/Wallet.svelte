<!-- Everyone's page as a card in a deck. Pull one out and it is the page. -->
<script lang="ts">
  import { Dock, Edge, Panes, Plane, Stack, Swap, Text } from '../../../coastal';
  import Answer from '../Answer.svelte';
  import type { Picking } from '../picking.svelte';
  let { picking, high }: { picking: Picking; high: number } = $props();
  const says = $derived(picking.line ?? 'Who’s watching?');
</script>

<Edge at="bottom" shade stands={high} />
<Panes as="deck" people={picking.all} label="Profiles" picked={picking.asks ?? (picking.open ? undefined : picking.front)} onpick={picking.pick}><Answer {picking} only /></Panes>
<Plane><Dock at="top"><Stack center><Swap fit what={says}>{#snippet children(says)}<Text as="h1" role="title">{says}</Text>{/snippet}</Swap></Stack></Dock></Plane>
