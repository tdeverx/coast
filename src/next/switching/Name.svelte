<!-- Who is looked at, and what is asked of them or what went wrong. -->
<script lang="ts">
  import { Stack, Swap, Text } from 'coastal';
  import type { Picking } from './picking.svelte';
  let { picking }: { picking: Picking } = $props();
</script>

<Stack center gap="nest">
  <Swap fit what={picking.person?.name}>{#snippet children(name)}<Text as="h1" role="hero">{name}</Text>{/snippet}</Swap>
  <div role="status"><Swap fit what={picking.line}>{#snippet children(line)}<Text quiet>{line}</Text>{/snippet}</Swap></div>
</Stack>
