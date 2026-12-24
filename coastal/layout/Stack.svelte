<!-- Things one after another. The gap is a name, never a number. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { gap = 'gap', across = false, spread = false, children }: {
    gap?: 'tight' | 'nest' | 'gap' | 'section';
    across?: boolean;
    /** Pushes the first and the last to either end. */
    spread?: boolean;
    children: Snippet;
  } = $props();
</script>

<div class="stack" class:across class:spread data-gap={gap}>{@render children()}</div>

<style>
  .stack { display: grid; grid-template-columns: minmax(0, 1fr); }
  .across { display: flex; align-items: center; }
  .spread { justify-content: space-between; }
  [data-gap='tight'] { gap: var(--space-tight); }
  [data-gap='nest'] { gap: var(--space-nest); }
  [data-gap='gap'] { gap: var(--space-gap); }
  [data-gap='section'] { gap: var(--space-section); }
</style>
