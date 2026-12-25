<!--
  Stands things in their layer, always the same distance from the edge.
  One thing, one panel wide. Or the strip along the top, with one thing on the left and one on the right.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useMotion } from '../materials/linked.svelte';
  let { at, wide = false, above = false, shown = true, children, start, end, leave = 0, width = $bindable(0) }: {
    /** Middle of the foot, middle of the screen, the foot of the left side, or middle of the top. With `start` or `end` it is the strip along the top. */
    at: 'bottom' | 'center' | 'left' | 'top';
    /** From edge to edge instead of one panel wide. */
    wide?: boolean;
    /** Leaves the strip along the bottom free, for the player. Or this much of it, in px, and it goes along when that changes. */
    above?: boolean | number;
    /** Lets it step aside, like when a film hides its controls. */
    shown?: boolean;
    /** The one thing that stands there. */
    children?: Snippet;
    /** In place of one thing: what stands on the left of the strip along the top. It takes the room it needs, up to what stands on the right. */
    start?: Snippet;
    /** What stands on the right of that strip. */
    end?: Snippet;
    /** Room on the right of the strip, in px, for what stands there in another layer. */
    leave?: number;
    /** How wide what stands on the right is, to pass on as `leave`. */
    width?: number;
  } = $props();
  const { focus, follow } = useMotion();
</script>

<div class="dock" class:ends={start || end} class:wide class:above={above === true} data-at={at} inert={!shown} {@attach focus(() => shown)} {@attach follow('--above', () => (typeof above === 'number' ? above : 0), 'refocus')}>
  {#if start || end}<div>{@render start?.()}</div><div bind:offsetWidth={width} style:width={leave ? `${leave}px` : undefined}>{@render end?.()}</div>
  {:else}<div>{@render children?.()}</div>{/if}
</div>

<style>
  .dock { --above: 0px; position: absolute; inset: 0; padding: var(--space-edge) var(--space-edge) calc(var(--space-edge) + var(--above)); display: grid; justify-items: center; opacity: 0; visibility: hidden; pointer-events: none; }
  .dock > div { width: min(100%, var(--size-panel)); }
  .wide > div { width: 100%; }
  .above { padding-bottom: calc(var(--space-edge) + var(--height-row) + var(--space-gap)); }
  [data-at='bottom'] { align-items: end; }
  [data-at='left'] { align-items: end; justify-items: start; }
  [data-at='top'] { align-items: start; }
  [data-at='center'] { align-items: center; }
  /* The strip is only as high as what stands on it, so the page under it stays in reach. */
  .ends {
    inset: 0 0 auto;
    grid-template-columns: minmax(0, max-content) max-content;
    min-height: calc(var(--size-control) + 2 * var(--space-edge));
    justify-content: space-between;
    justify-items: normal;
    align-items: normal;
    gap: var(--space-gap);
    padding: var(--space-edge);
  }
  .ends > div { width: auto; }
</style>
