<!--
  A picture out of focus, as a ground for something in its colours. The browser blurs the picture itself, once: a blur of what lies behind something
  is worked out again with every step it moves. It fills what it stands in, and that cuts it off.
-->
<script lang="ts">
  import { gone } from '../elements/gone';
  import { onPicture } from '../tokens/materials';
  let { art, from = 'top', paper = false }: {
    art: string;
    /** Which end of the picture stays in sight where it is cut off. */
    from?: 'top' | 'bottom';
    /** With a wash over it, so words and cards can stand on it. It steps back with what it stands in, which hands down `--share`. */
    paper?: boolean;
  } = $props();
</script>

<img src={art} alt="" draggable="false" onerror={gone} data-from={from} style:--soft="{onPicture.blur}px" />{#if paper}<i></i>{/if}

<style>
  /* by hand: past every side by more than twice the blur, where it would run out into nothing */
  img { position: absolute; inset: calc(-2 * var(--space-edge)); display: block; width: calc(100% + 4 * var(--space-edge)); height: calc(100% + 4 * var(--space-edge)); object-fit: cover; object-position: top; filter: blur(var(--soft)); }
  [data-from='bottom'] { object-position: bottom; }
  /* by hand: words can be read on it, a black picture still makes a ticket on a black page, and it steps back as far as a card */
  i { position: absolute; inset: 0; background: color-mix(in srgb, color-mix(in srgb, var(--ink) calc(var(--share, 1) * 0.3 * 100%), var(--canvas)) calc(100% * (0.45 + (1 - var(--share, 1)) * 0.5)), transparent); }
</style>
