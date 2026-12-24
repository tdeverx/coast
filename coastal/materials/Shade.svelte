<!-- Darkens what is behind it: evenly, or towards one edge on the same curve as the blur. -->
<script lang="ts">
  import { fade } from './materials';
  let { edge, solid = false }: {
    /** Leave it out to darken evenly. */
    edge?: 'top' | 'right' | 'bottom' | 'left';
    /** Ends in the page colour, so a picture runs into the page. */
    solid?: boolean;
  } = $props();
</script>

<div class="shade" class:solid style:background={edge && fade(edge, 'var(--to)')}></div>

<style>
  .shade { --to: var(--fill-shade); position: absolute; inset: 0; pointer-events: none; background: var(--to); }
  .solid { --to: var(--canvas); }
</style>
