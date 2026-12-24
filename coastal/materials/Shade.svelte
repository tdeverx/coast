<!-- Darkens what is behind it: evenly, or towards one edge on the same curve as the blur. -->
<script lang="ts">
  import { fade } from './materials';
  let { edge, solid = false, soon = false }: {
    /** Leave it out to darken evenly. */
    edge?: 'top' | 'right' | 'bottom' | 'left';
    /** Ends in the page colour, so a picture runs into the page. */
    solid?: boolean;
    /** Is all there after as much as a blur reaches, and stays so up to the edge. For words that start right there. */
    soon?: boolean;
  } = $props();
</script>

<div class="shade" class:solid style:background={edge && fade(edge, 'var(--to)', soon ? 'var(--reach-blur)' : undefined)}></div>

<style>
  .shade { --to: var(--fill-shade); position: absolute; inset: 0; pointer-events: none; background: var(--to); }
  .solid { --to: var(--canvas); }
</style>
