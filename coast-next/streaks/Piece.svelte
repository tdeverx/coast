<!-- One time of a streak as a piece of its picture, wherever a take puts it. The others step back while one is pointed at. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { i, art, x, y, w, h, turn = 0, from = 'center', corner = 8, back = 0, scale = 1, shown = 1, children }: {
    i: number; art?: string; x: number; y: number; w: number; h: number;
    /** In degrees, round `from`. */
    turn?: number; from?: string; corner?: number;
    /** How far it steps back into the dark, from 0 to 1. */
    back?: number;
    scale?: number; shown?: number; children?: Snippet;
  } = $props();
</script>

<div class="piece" data-corner data-time={i} style:--corner="{corner}px" style:--side="{Math.min(w, h)}px" style:width="{w}px" style:height="{h}px" style:transform="translate({x}px, {y}px) rotate({turn}deg) scale({scale})" style:transform-origin={from} style:opacity={shown}>
  {#if art}<img data-cover src={art} alt="" draggable="false" />{/if}
  <span class="back" style:opacity={back}></span>
  {@render children?.()}
</div>

<style>
  .piece { position: absolute; top: 0; left: 0; overflow: hidden; background: var(--fill-quiet); }
  .back { position: absolute; inset: 0; background: var(--canvas); }
</style>
