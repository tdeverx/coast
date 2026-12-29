<!-- Concept piece, not in the kit: one part of the sidebar with its name over it, the way `Cells` and `Rows` have theirs. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Stack, Text } from '../../../coastal';
  let { title, children }: { title: string; children: Snippet } = $props();
</script>

<div data-arrives><Stack gap="nest"><div data-beside data-ends="all"><Text as="h3">{title}</Text></div>{@render children()}</Stack></div>
