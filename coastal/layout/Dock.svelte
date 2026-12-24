<!-- Stands one thing in its layer, one panel wide and always the same distance from the edge. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useMotion } from '../materials/linked.svelte';
  let { at, wide = false, above = false, children }: {
    /** Middle of the foot, middle of the screen, the foot of the left side, or middle of the top. */
    at: 'bottom' | 'center' | 'left' | 'top';
    /** From edge to edge instead of one panel wide. */
    wide?: boolean;
    /** Leaves the strip along the bottom free, for the player. Or this much of it, in px, and it goes along when that changes. */
    above?: boolean | number;
    children: Snippet;
  } = $props();
  const { follow } = useMotion();
</script>

<div class="dock" class:wide class:above={above === true} data-at={at} {@attach follow('--above', () => (typeof above === 'number' ? above : 0), 'refocus')}><div>{@render children()}</div></div>

<style>
  .dock { --above: 0px; position: absolute; inset: 0; padding: var(--space-edge) var(--space-edge) calc(var(--space-edge) + var(--above)); display: grid; justify-items: center; pointer-events: none; }
  .dock > div { width: min(100%, var(--size-panel)); }
  .wide > div { width: 100%; }
  .above { padding-bottom: calc(var(--space-edge) + var(--height-row) + var(--space-gap)); }
  [data-at='bottom'] { align-items: end; }
  [data-at='left'] { align-items: end; justify-items: start; }
  [data-at='top'] { align-items: start; }
  [data-at='center'] { align-items: center; }
</style>
