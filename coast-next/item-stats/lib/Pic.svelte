<!-- A picture in a box, or the part of a larger one that shows through it. Every corner is the kit's. -->
<script lang="ts">
  import { scheme } from '../../../coastal/tokens/root';
  import type { Rect } from './draw';
  let { art, x, y, w, h, of, at, n = 0, corner = 20, turn = 0, z, aside = false, shade = 0, focus = '50% 30%' }: {
    art?: string; x: number; y: number; w: number; h: number;
    /** Where the whole picture lies, when this is only a window on it. */
    of?: Rect;
    at?: number; /** Its place in the row, from 0 to 1. */ n?: number; corner?: number; turn?: number; z?: number; aside?: boolean;
    /** How much darker, from 0 to 1. */
    shade?: number; focus?: string;
  } = $props();
</script>

<span class="pic comes" class:aside data-corner data-at={at} style:left="{x}px" style:top="{y}px" style:width="{w}px" style:height="{h}px" style:--n={n} style:--corner="{Math.min(corner, w / 2, h / 2)}px" style:--side="{Math.min(w, h)}px" style:rotate={turn ? `${turn}deg` : undefined} style:z-index={z}>
  {#if art}<img src={art} alt="" draggable="false" style={of ? `left:${of.x - x}px;top:${of.y - y}px;width:${of.w}px;height:${of.h}px;object-position:${focus}` : `inset:0;width:100%;height:100%;object-position:${focus}`} />{/if}
  {#if shade}<i style:opacity={scheme.now === 'light' ? Math.min(0.86, shade * 1.5) : shade}></i>{/if}
</span>

<style>
  .pic { position: absolute; display: block; overflow: hidden; background: var(--fill-quiet); }
  img { position: absolute; display: block; max-width: none; object-fit: cover; }
  i { position: absolute; inset: 0; background: var(--canvas); }
</style>
