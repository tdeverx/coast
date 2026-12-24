<!-- Things one after another. The gap is a name, never a number. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { gap = 'gap', across = false, spread = false, onsend, children }: {
    gap?: 'tight' | 'nest' | 'gap' | 'section';
    across?: boolean;
    /** Pushes the first and the last to either end. */
    spread?: boolean;
    /** Makes it a form: Enter in a `Field` or a `Button` with `submit` sends it. The page stays, what happens next is up to you. */
    onsend?: (what: FormData) => void;
    children: Snippet;
  } = $props();
</script>

<svelte:element this={onsend ? 'form' : 'div'} class="stack" class:across class:spread data-gap={gap} onsubmit={onsend && ((event: SubmitEvent) => { event.preventDefault(); onsend(new FormData(event.currentTarget as HTMLFormElement)); })}>{@render children()}</svelte:element>

<style>
  .stack { display: grid; grid-template-columns: minmax(0, 1fr); }
  .across { display: flex; align-items: center; }
  /* What is as wide as there is room takes what the others leave. */
  .across > :global(.coastal-surface:not([data-fit], [data-shape='circle'])) { flex: 1; }
  .spread { justify-content: space-between; }
  [data-gap='tight'] { gap: var(--space-tight); }
  [data-gap='nest'] { gap: var(--space-nest); }
  [data-gap='gap'] { gap: var(--space-gap); }
  [data-gap='section'] { gap: var(--space-section); }
</style>
