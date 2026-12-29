<!-- One part of a side with its name over it, the way `Cells` and `Rows` have theirs, for what has none of its own. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Text from '../elements/Text.svelte';
  import Stack from './Stack.svelte';
  let { title, runs = false, children }: {
    title: string;
    /** Holds a `Section` of cards: they are as high as on a page, and run on past the side and out along with the blur behind it. */
    runs?: boolean;
    children: Snippet;
  } = $props();
</script>

<div class:runs data-runs={runs || undefined} data-arrives><Stack gap="nest"><div data-beside data-ends="all"><Text as="h3">{title}</Text></div>{@render children()}</Stack></div>

<style>
  .runs { --outer-card: var(--size-card); }
</style>
