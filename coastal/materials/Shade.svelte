<!-- Darkens what is behind it: evenly, or stronger towards one edge. -->
<script lang="ts">
  let { edge, solid = false }: {
    /** Leave it out to darken evenly. */
    edge?: 'top' | 'right' | 'bottom' | 'left';
    /** Ends in the page colour, so a picture runs into the page. */
    solid?: boolean;
  } = $props();
</script>

<div class="shade" class:solid data-edge={edge}></div>

<style>
  .shade { --to: var(--fill-shade); position: absolute; inset: 0; pointer-events: none; background: var(--to); }
  .solid { --to: var(--canvas); }
  [data-edge='top'] { background: linear-gradient(to top, transparent, var(--curve-shade), var(--to)); }
  [data-edge='bottom'] { background: linear-gradient(to bottom, transparent, var(--curve-shade), var(--to)); }
  [data-edge='right'] { background: linear-gradient(to right, transparent, var(--curve-shade), var(--to)); }
  [data-edge='left'] { background: linear-gradient(to left, transparent, var(--curve-shade), var(--to)); }
</style>
