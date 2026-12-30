<!-- Darkens what is behind it: evenly, or towards one edge on the same curve as the blur. Or lights it, where a picture is missing. -->
<script lang="ts">
  import { scheme } from '../tokens/root';
  import { fade, glow as shine } from './materials';
  let { edge, solid = false, words = false, glow }: {
    /** Leave it out to darken evenly. */
    edge?: 'top' | 'right' | 'bottom' | 'left';
    /** Ends in the page colour, so a picture runs into the page. */
    solid?: boolean;
    /** Words stand on it, over a picture. By day it is there twice, since a dark picture shows through white all the way up to where the words begin. Only with an `edge`. */
    words?: boolean;
    /** A colour. Its light instead of a dark, for where there should be a picture and there is none. */
    glow?: string;
  } = $props();
</script>

{#if words && edge && scheme.now === 'light'}<div class="shade" style:background={fade(edge, 'var(--to)')}></div>{/if}
<div class="shade" class:solid style:background={glow ? shine(`color-mix(in srgb, ${glow} var(--opacity-rest), var(--canvas))`) : edge && fade(edge, 'var(--to)')}></div>

<style>
  .shade { --to: var(--fill-shade); position: absolute; inset: 0; pointer-events: none; background: var(--to); }
  .solid { --to: var(--canvas); }
</style>
