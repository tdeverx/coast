<!-- Things one after another. The gap is a name, never a number. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { gap = 'gap', across = false, spread = false, center = false, end = false, onsend, children }: {
    gap?: 'tight' | 'nest' | 'gap' | 'section';
    /** Side by side. `wrap` goes on to the next line when there is no more room, `columns` are as many as fit, each at least one panel wide. */
    across?: boolean | 'wrap' | 'columns';
    /** Pushes the first and the last to either end. */
    spread?: boolean;
    /** Everything in the middle, its words too. For the one thing a screen asks. */
    center?: boolean;
    /** Everything at the far end, each as wide as it is. For what belongs to that side, like what was said on a wide `Card`. */
    end?: boolean;
    /** Makes it a form: Enter in a `Field` or a `Button` with `submit` sends it. The page stays, what happens next is up to you. */
    onsend?: (what: FormData) => void;
    children: Snippet;
  } = $props();
</script>

<svelte:element this={onsend ? 'form' : 'div'} class="stack" class:across={across && across !== 'columns'} class:wrap={across === 'wrap'} class:columns={across === 'columns'} class:spread class:center class:end data-gap={gap} onsubmit={onsend && ((event: SubmitEvent) => { event.preventDefault(); onsend(new FormData(event.currentTarget as HTMLFormElement)); })}>{@render children()}</svelte:element>

<style>
  .stack { display: grid; grid-template-columns: minmax(0, 1fr); }
  .across { display: flex; align-items: center; }
  /* What is as wide as there is room takes what the others leave. */
  .across:not(.wrap) > :global(.coastal-surface:not([data-fit], [data-shape='circle'])) { flex: 1; min-width: 0; }
  .wrap { flex-wrap: wrap; }
  .columns { grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--size-panel)), 1fr)); align-items: start; }
  .center { justify-items: center; justify-content: center; text-align: center; }
  .end { justify-items: end; }
  /* To the ends of what it stands in, also where that puts things side by side. */
  .spread { flex: 1; justify-content: space-between; }
  [data-gap='tight'] { gap: var(--space-tight); }
  [data-gap='nest'] { gap: var(--space-nest); }
  [data-gap='gap'] { gap: var(--space-gap); }
  [data-gap='section'] { gap: var(--space-section); }
</style>
