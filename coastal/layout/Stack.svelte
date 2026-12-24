<!-- Things one after another. The gap is a name, never a number. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { gap = 'gap', across = false, spread = false, children }: {
    gap?: 'tight' | 'nest' | 'gap' | 'section';
    /** Side by side. `wrap` goes on to the next line when there is no more room, `columns` are as many as fit, each at least one panel wide. */
    across?: boolean | 'wrap' | 'columns';
    /** Pushes the first and the last to either end. */
    spread?: boolean;
    children: Snippet;
  } = $props();
</script>

<div class="stack" class:across={across && across !== 'columns'} class:wrap={across === 'wrap'} class:columns={across === 'columns'} class:spread data-gap={gap}>{@render children()}</div>

<style>
  .stack { display: grid; grid-template-columns: minmax(0, 1fr); }
  .across { display: flex; align-items: center; }
  .wrap { flex-wrap: wrap; }
  .columns { grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--size-panel)), 1fr)); align-items: start; }
  .spread { justify-content: space-between; }
  [data-gap='tight'] { gap: var(--space-tight); }
  [data-gap='nest'] { gap: var(--space-nest); }
  [data-gap='gap'] { gap: var(--space-gap); }
  [data-gap='section'] { gap: var(--space-section); }
</style>
