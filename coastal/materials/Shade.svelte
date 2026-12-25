<!-- Darkens what is behind it: evenly, or towards one edge on the same curve as the blur. Or lights it, where a picture is missing. -->
<script lang="ts">
  import { fade, glow as shine } from './materials';
  let { edge, solid = false, glow, from = 'side' }: {
    /** Leave it out to darken evenly. */
    edge?: 'top' | 'right' | 'bottom' | 'left';
    /** Ends in the page colour, so a picture runs into the page. */
    solid?: boolean;
    /** A colour. Its light instead of a dark, for where there should be a picture and there is none. */
    glow?: string;
    /** Where the light comes in: where a sun would be, or over the top edge, as if it stood behind the bar. */
    from?: 'side' | 'top';
  } = $props();
</script>

<div class="shade" class:solid style:background={glow ? shine(`color-mix(in srgb, ${glow} var(--opacity-rest), var(--canvas))`, from) : edge && fade(edge, 'var(--to)')}></div>

<style>
  .shade { --to: var(--fill-shade); position: absolute; inset: 0; pointer-events: none; background: var(--to); }
  .solid { --to: var(--canvas); }
</style>
