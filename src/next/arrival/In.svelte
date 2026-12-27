<!-- The way in, in the sidebar where everything about you is later too. Each step slides in over the last like a page in Settings, with its way back in the same corner. -->
<script lang="ts">
  import { Button, Side, Stack, Text, type SidePage } from 'coastal';
  import type { Arrival } from './arrival.svelte';
  import type { StepId } from './entries';
  import Step from './Step.svelte';
  let { arrival }: { arrival: Arrival } = $props();
  const first = $derived(arrival.trail[0]!), here = $derived(!arrival.whole && !arrival.over), picks = $derived(arrival.step === 'picture' || arrival.step === 'pack');
  const deeper = $derived<SidePage | undefined>(arrival.trail.length > 1 ? { id: arrival.step, title: arrival.title, content: drawn } : undefined);
</script>

{#snippet drawn(_: boolean, page: SidePage)}<Step {arrival} step={page.id as StepId} />{/snippet}

<Side label="Sign in" open={here} {deeper} back={arrival.backs && here ? arrival.back : undefined} footed={picks}>
  {#snippet foot()}<Button tinted icon="arrow" label={arrival.step === 'pack' ? 'Done' : 'Continue'} onclick={arrival.pictured} />{/snippet}
  <Stack><Text as="h1" role="title">{arrival.titleOf(first)}</Text><Step {arrival} step={first} /></Stack>
</Side>
