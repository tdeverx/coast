<!-- NEW. One piece of glass that can be any size, from a pill to a whole screen. What is on it does not move
     or squash as it grows: it is already where it will be, and the glass uncovers it. -->
<script module lang="ts">
  export type Box = { x: number; y: number; w: number; h: number; r: number };
  export const between = (a: Box, b: Box, t: number): Box => { const m = (x: number, y: number) => x + (y - x) * t; return { x: m(a.x, b.x), y: m(a.y, b.y), w: Math.max(0, m(a.w, b.w)), h: Math.max(0, m(a.h, b.h)), r: Math.max(0, m(a.r, b.r)) }; };
</script>
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { box, glass = 1, edge = 1, label, inert = false, children, el = $bindable() }: { box: Box; /** How much of it is plain glass, 0 to 1. */ glass?: number; edge?: number; label: string; inert?: boolean; children: Snippet; el?: HTMLElement } = $props();
</script>
<aside aria-label={label} {inert} bind:this={el} style:left={`${box.x}px`} style:top={`${box.y}px`} style:width={`${box.w}px`} style:height={`${box.h}px`} style:border-radius={`${box.r}px`}>
  {#if glass > .01}<i class="skin" style:opacity={glass}></i>{/if}
  <div class="stage" style:transform={`translate(${-box.x}px,${-box.y}px)`}>{@render children()}</div>
  <i class="rim" style:opacity={edge}></i>
</aside>
<style>
  aside { position: fixed; z-index: 20; overflow: hidden; color: #fff; } .stage { position: absolute; left: 0; top: 0; width: 100vw; height: 100dvh; } i { position: absolute; inset: 0; border-radius: inherit; pointer-events: none; }
  .skin { background: rgb(8 10 15 / .62); backdrop-filter: blur(28px) saturate(1.5); } .rim { box-shadow: inset 0 0 0 1px rgb(255 255 255 / .12), inset 0 1.5px 1px -.5px rgb(255 255 255 / .5); }
  @media (prefers-reduced-transparency: reduce) { .skin { background: rgb(12 14 20 / .96); backdrop-filter: none; } }
</style>
