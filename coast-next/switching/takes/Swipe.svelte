<!-- One page at a time, the whole screen. Swipe up for the next person. -->
<script lang="ts">
  import { Dock, Edge, Panes, Plane, Stack, Swap, Text } from '../../../coastal';
  import Answer from '../Answer.svelte';
  import type { Picking } from '../picking.svelte';
  let { picking }: { picking: Picking } = $props();
  const says = $derived(picking.wrong ? 'Wrong PIN, try again' : 'Who’s watching?');
</script>

<Panes as="pages" people={picking.all} label="Profiles" bind:front={() => picking.front, picking.look} picked={picking.asks ?? (picking.open ? undefined : picking.front)} onpick={picking.pick}><Answer {picking} /></Panes>
<Edge at="top" shade />
<Plane><Dock at="top"><Stack center><Swap fit what={says}>{#snippet children(says)}<Text as="h1" role="title">{says}</Text>{/snippet}</Swap></Stack></Dock></Plane>
