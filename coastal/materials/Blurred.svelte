<!--
  A picture out of focus, as a ground for something in its colours. The browser blurs the picture itself, once: a blur of what lies behind something
  is worked out again with every step it moves. It fills what it stands in, and that cuts it off.
-->
<script lang="ts">
  import { gone } from '../elements/gone';
  import type { Attachment } from 'svelte/attachments';
  import { onPicture } from '../tokens/materials';
  let { art, from = 'top', paper = false, hides = false }: {
    art: string;
    /** Which end of the picture stays in sight where it is cut off. */
    from?: 'top' | 'bottom';
    /** With a wash over it, so words and cards can stand on it. It steps back with what it stands in, which hands down `--share`. */
    paper?: boolean;
    /** Nobody may see what is on it, only its colours. Glass over it draws a picture itself, without the blur, so here there is no more to it than a few dots. */
    hides?: boolean;
  } = $props();
  /** by hand: enough for its colours and where they are, too few for a face. As wide as a wide picture */
  const dots = { across: 32, high: 18 };
  const draws = (art: string): Attachment<HTMLCanvasElement> => (canvas) => {
    const picture = new Image();
    let here = true;
    picture.onload = () => { const pen = canvas.getContext('2d'); if (here && pen) { pen.imageSmoothingQuality = 'high'; pen.drawImage(picture, 0, 0, canvas.width, canvas.height); } };
    picture.src = art;
    return () => { here = false; };
  };
</script>

{#if hides}<canvas width={dots.across} height={dots.high} style:--soft="{onPicture.blur}px" {@attach draws(art)}></canvas>{:else}<img src={art} alt="" draggable="false" onerror={gone} data-from={from} style:--soft="{onPicture.blur}px" />{/if}{#if paper}<i></i>{/if}

<style>
  /* by hand: past every side by more than twice the blur, where it would run out into nothing */
  img, canvas { position: absolute; inset: calc(-2 * var(--space-edge)); display: block; width: calc(100% + 4 * var(--space-edge)); height: calc(100% + 4 * var(--space-edge)); object-fit: cover; object-position: top; filter: blur(var(--soft)); }
  [data-from='bottom'] { object-position: bottom; }
  /* by hand: words can be read on it, a black picture still makes a ticket on a black page, and it steps back as far as a card */
  i { position: absolute; inset: 0; background: color-mix(in srgb, color-mix(in srgb, var(--ink) calc(var(--share, 1) * 0.3 * 100%), var(--canvas)) calc(100% * (0.45 + (1 - var(--share, 1)) * 0.5)), transparent); }
</style>
