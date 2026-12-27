<!-- Who is looked at, and a few words about them or what went wrong. -->
<script lang="ts">
  import { Stack, Swap, Text } from '../../coastal';
  import type { Picking } from './picking.svelte';
  let { picking, large = false }: { picking: Picking; large?: boolean } = $props();
  const line = $derived(picking.wrong ? 'Wrong PIN, try again' : picking.locked(picking.front) ? 'Enter PIN' : picking.person.line);
</script>

<Stack center gap={large ? 'nest' : 'tight'}>
  <Swap fit what={picking.person.name}>{#snippet children(name)}<Text as="h1" role={large ? 'hero' : 'title'}>{name}</Text>{/snippet}</Swap>
  <Swap fit what={line}>{#snippet children(line)}<Text quiet>{line}</Text>{/snippet}</Swap>
</Stack>
