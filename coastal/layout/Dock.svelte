<!-- Stands one thing in its layer, one panel wide and always the same distance from the edge. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Plane from '../materials/Plane.svelte';
  import Shade from '../materials/Shade.svelte';
  let { at, wide = false, above = false, shade = false, children }: {
    /** Middle of the foot, middle of the screen, half way down the left, or the top left corner. */
    at: 'bottom' | 'center' | 'left' | 'top';
    /** From edge to edge instead of one panel wide. */
    wide?: boolean;
    /** Leaves the strip along the bottom free, for the player. */
    above?: boolean;
    /** Darkens everything behind it, for a dialog. */
    shade?: boolean;
    children: Snippet;
  } = $props();
</script>

{#if shade}<Plane><Shade /></Plane>{/if}
<div class="dock" class:wide class:above data-at={at}><div>{@render children()}</div></div>

<style>
  .dock { position: absolute; inset: 0; padding: var(--space-edge); display: grid; justify-items: center; pointer-events: none; }
  .dock > div { width: min(100%, var(--size-panel)); }
  .wide > div { width: 100%; }
  .above { padding-bottom: calc(var(--space-edge) + var(--height-row) + var(--space-gap)); }
  [data-at='bottom'] { align-items: end; }
  [data-at='left'] { align-items: center; justify-items: start; }
  [data-at='top'] { align-items: start; justify-items: start; }
  [data-at='center'] { align-items: center; }
</style>
