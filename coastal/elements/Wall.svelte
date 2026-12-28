<!-- A wall of posters, leaning, as large as what it stands in: what a network or a studio has made, behind its name. It scrolls while `moves` is on, and stays where it came to. -->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { grey } from '../materials/grey';
  import { useLink, useMotion } from '../materials/linked.svelte';
  import { nearScreen } from '../materials/near';
  import { resized } from '../materials/resized';
  import { drawnOn, page } from './leaning';
  let { arts, moves = false }: {
    /** The posters, as many as there are. The more, the longer it takes until one comes back. */
    arts: string[];
    /** Whether it scrolls, like while someone points at what it is the picture of. */
    moves?: boolean;
  } = $props();
  const link = useLink(), { share } = useMotion();
  let pace = 0, moving: { on: (dt: number, share: number) => void; draw: () => void } | undefined, runs = false, rest = () => {};
  const drawn: Attachment<HTMLCanvasElement> = (canvas) => {
    const all = arts, style = getComputedStyle(canvas), one = drawnOn(link, [canvas], { gap: parseFloat(style.columnGap), corner: parseFloat(style.getPropertyValue('--radius')) / 2, sharp: Math.min(2, devicePixelRatio) }, page);
    let there = true, size = () => {};
    one.begin(all.length);
    const sight = nearScreen(canvas, (is) => {
      if (!is) return;
      sight();
      all.forEach((art, at) => { const picture = new Image(); picture.onload = () => { if (there) one.has(at, picture); }; picture.src = art; });
      size = resized(one.draw, canvas);
    });
    moving = one;
    return () => { there = false; one.end(); moving = undefined; sight(); size(); };
  };
  $effect(() => {
    if (!moves || link.still || runs) return;
    runs = true;
    rest = link.glide((dt) => { if (pace) moving?.on(Math.min(dt, 0.1), pace); return (runs = moves || pace > 0); }); // by hand: after a pause it does not jump
  });
  $effect(() => () => rest());
  $effect(() => { void grey.on; moving?.draw(); });
</script>

<canvas aria-hidden="true" {@attach drawn} {@attach share('--slid', () => moves, 'push', { hear: (now) => { pace = Math.max(0, now); } })}></canvas>

<style>
  canvas { position: absolute; inset: 0; display: block; width: 100%; height: 100%; column-gap: var(--space-gap); }
</style>
