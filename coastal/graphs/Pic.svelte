<!-- A picture in a box, or the part of a larger one that shows through it. -->
<script lang="ts">
  import { useAside } from './aside.svelte';
  import { gone } from '../elements/gone';
  import Shade from '../materials/Shade.svelte';
  import type { Rect } from './draw';
  const back = useAside();
  let { art, x, y, w, h, of, at, n = 0, round = false, corner, aside = false, dim }: {
    art?: string; x: number; y: number; w: number; h: number;
    /** Where the whole picture lies, when this is only a window on it. */
    of?: Rect;
    at?: number;
    /** When it comes, from 0 to 1. */
    n?: number;
    round?: boolean; /** Another corner than its own, for one that stands in another. */ corner?: number; aside?: boolean;
    /** Darker, under words, or for what has not been yet. An edge: only there, where words stand on a picture that stays bright. */
    dim?: 'words' | 'ahead' | 'top' | 'bottom';
  } = $props();
</script>

<span class="pic comes" class:small={Math.min(w, h) < 88} {@attach back(() => aside)} class:round data-corner={round ? undefined : ''} data-at={at} style:left="{x}px" style:top="{y}px" style:width="{w}px" style:height="{h}px" style:--n={n} style:--corner={corner === undefined ? undefined : `${corner}px`} style:--side="{Math.min(w, h)}px">
  {#if art && of}<span class="whole" style:left="{of.x - x}px" style:top="{of.y - y}px" style:width="{of.w}px" style:height="{of.h}px"><img data-cover src={art} alt="" draggable="false" onerror={gone} /></span>
  {:else if art}<img data-cover="out" src={art} alt="" draggable="false" onerror={gone} />{/if}
  {#if dim === 'top' || dim === 'bottom'}<span class="edge" class:low={dim === 'bottom'}><Shade edge={dim} words /></span>{:else if dim}<span class="dim" class:ahead={dim === 'ahead'}></span>{/if}
</span>

<style>
  .pic { --corner: var(--radius); position: absolute; display: block; overflow: hidden; background: var(--fill-quiet); }
  /* As small as what stands nested in something else. */
  .small { --corner: var(--space-nest); }
  .round { border-radius: var(--radius-round); }
  .whole { position: absolute; display: block; }
  /* No higher than the words need, so the rest of the picture stays as it is. */
  .edge { position: absolute; inset: 0 0 auto; height: min(100%, var(--height-rows)); }
  .low { inset: auto 0 0; }
  .dim { position: absolute; inset: 0; background: var(--fill-shade); }
  /* by hand: as dark as a piece of a `Mosaic` that someone has not got yet */
  .ahead { background: color-mix(in srgb, var(--canvas) calc(0.88 * 100%), transparent); }
</style>
