<!-- What this step is about, and a few words more where they are needed. -->
<script lang="ts">
  import { Stack, Swap, Text } from '../../coastal';
  import type { Arrival } from './arrival.svelte';
  let { arrival, center = false }: { arrival: Arrival; center?: boolean } = $props();
  /** A name is what the screen is about. */
  const named = $derived(arrival.step === 'who' || (arrival.way === 'known' && ['how', 'password'].includes(arrival.step)));
</script>

<Stack {center} gap="tight">
  <Swap fit id={arrival.title} what={{ title: arrival.title, named }}>{#snippet children({ title, named })}<Text as="h1" role={named && center ? 'hero' : 'long'}>{title}</Text>{/snippet}</Swap>
  <Swap fit what={arrival.line}>{#snippet children(line)}<Text quiet>{line}</Text>{/snippet}</Swap>
</Stack>
