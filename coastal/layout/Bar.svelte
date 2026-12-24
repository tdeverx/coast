<!-- The strip along the top: one thing on the left, one on the right, both on the edge. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { shown = true, start, end, leave = 0, width = $bindable(0) }: {
    /** Lets it step aside, like when a film hides its controls. */
    shown?: boolean;
    start?: Snippet;
    end?: Snippet;
    /** Room on the right, in px, for what stands there in another layer. */
    leave?: number;
    /** How wide what stands on the right is, to pass on as `leave`. */
    width?: number;
  } = $props();
</script>

<div class="bar" class:shown inert={!shown}><div>{@render start?.()}</div><div bind:offsetWidth={width} style:width={leave ? `${leave}px` : undefined}>{@render end?.()}</div></div>

<style>
  .bar {
    position: absolute;
    inset: 0 0 auto;
    display: grid;
    grid-template-columns: minmax(0, var(--size-panel)) max-content;
    min-height: calc(var(--size-control) + 2 * var(--space-edge));
    justify-content: space-between;
    gap: var(--space-gap);
    padding: var(--space-edge);
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
    transition: opacity var(--motion), visibility var(--motion);
  }
  .shown { opacity: 1; visibility: visible; }
</style>
