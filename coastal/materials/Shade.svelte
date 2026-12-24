<!-- Darkens what is behind it: evenly, towards one edge on the same curve as the blur, or out of the corner where words stand on a picture. -->
<script lang="ts">
  import { fade, pool } from './materials';
  let { edge, solid = false, pool: corner = false, glow = false, tint }: {
    /** Leave it out to darken evenly. */
    edge?: 'top' | 'right' | 'bottom' | 'left';
    /** Ends in the page colour, so a picture runs into the page. */
    solid?: boolean;
    /** Out of the corner at the foot where words start, and gone before it reaches the other side. */
    pool?: boolean;
    /** The light of its `tint` instead of a dark, for where there should be a picture and there is none. */
    glow?: boolean;
    /** A colour out of the picture. The dark then is a dark of that colour. */
    tint?: string;
  } = $props();
  const deep = $derived(tint && `color-mix(in srgb, ${tint} var(${glow ? '--opacity-rest' : '--opacity-off'}), var(--canvas))`);
  const to = $derived(deep ?? 'var(--to)');
</script>

<div class="shade" class:solid={solid || corner} style:background={glow ? tint && pool('sky', to) : corner ? pool('words', to) : edge && fade(edge, to)}></div>

<style>
  .shade { --to: var(--fill-shade); position: absolute; inset: 0; pointer-events: none; background: var(--to); }
  .solid { --to: var(--canvas); }
</style>
