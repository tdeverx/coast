<!--
  A picture out of focus, as a ground for something in its colours. The browser blurs the picture itself, once: a blur of what lies behind something
  is worked out again with every step it moves. It fills what it stands in, and that cuts it off.
-->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { gone } from '../elements/gone';
  import { onPicture } from '../tokens/materials';
  let { art, from = 'top', hides = false }: {
    art: string;
    /** Which end of the picture stays in sight where it is cut off. */
    from?: 'top' | 'bottom';
    /** Nobody may see what is on it, only its colours. Glass over it draws a picture itself, without the blur, so here there is no more to it than a few dots. */
    hides?: boolean;
  } = $props();
  /** by hand: enough for its colours and where they are, too few for a face. As wide as a wide picture */
  const dots = { across: 32, high: 18 };
  /** by hand: each of them runs over into the next, so glass that draws them large shows no squares */
  const TIMES = 8;
  const draws = (art: string): Attachment<HTMLCanvasElement> => (canvas) => {
    const picture = new Image();
    let here = true;
    picture.onload = () => {
      const few = document.createElement('canvas'), small = few.getContext('2d'), pen = canvas.getContext('2d');
      if (!here || !small || !pen) return;
      few.width = dots.across; few.height = dots.high;
      small.imageSmoothingQuality = pen.imageSmoothingQuality = 'high';
      small.drawImage(picture, 0, 0, few.width, few.height);
      pen.drawImage(few, 0, 0, canvas.width, canvas.height);
    };
    picture.src = art;
    return () => { here = false; };
  };
</script>

{#if hides}<canvas width={dots.across * TIMES} height={dots.high * TIMES} style:--soft="{onPicture.blur}px" {@attach draws(art)}></canvas>{:else}<img src={art} alt="" draggable="false" onerror={gone} data-from={from} style:--soft="{onPicture.blur}px" />{/if}

<style>
  /* by hand: past every side by more than twice the blur, where it would run out into nothing */
  img, canvas { position: absolute; inset: calc(-2 * var(--space-edge)); display: block; width: calc(100% + 4 * var(--space-edge)); height: calc(100% + 4 * var(--space-edge)); object-fit: cover; object-position: top; filter: blur(var(--soft)); }
  [data-from='bottom'] { object-position: bottom; }
</style>
