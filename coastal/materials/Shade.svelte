<!-- Darkens what is behind it: evenly, towards one edge on the same curve as the blur, or out of the corner where words stand on a picture. -->
<script lang="ts">
  import { fade, fall, pool, type Fall } from './materials';
  let { edge, words, solid = false, pool: corner = false, glow = false, share = 1, tint }: {
    /** Leave it out to darken evenly. */
    edge?: 'top' | 'right' | 'bottom' | 'left';
    /** For a picture with words on it, where the dark holds on longer than the blur's curve: under the words at its foot, or evenly, where it runs into the page. */
    words?: Exclude<Fall, 'corner'>;
    /** Ends in the page colour, so a picture runs into the page. */
    solid?: boolean;
    /** Out of the corner at the foot where words start, and gone before it reaches the other side. */
    pool?: boolean;
    /** The light of its `tint` instead of a dark, for where there should be a picture and there is none. */
    glow?: boolean;
    /** With `pool`: how much of it there is, from 0 to 1. */
    share?: number;
    /** With `glow`: its colour, out of the picture that is not there. */
    tint?: string;
  } = $props();
  const deep = $derived(glow && tint && `color-mix(in srgb, ${tint} var(--opacity-rest), var(--canvas))`);
  const to = $derived(deep || 'var(--to)');
</script>

<div class="shade" class:solid={solid || corner} style:background={glow ? tint && pool('sky', to) : corner ? pool('words', to, share) : edge && (words ? fall(edge, words, to) : fade(edge, to))}></div>

<style>
  .shade { --to: var(--fill-shade); position: absolute; inset: 0; pointer-events: none; background: var(--to); }
  .solid { --to: var(--canvas); }
</style>
