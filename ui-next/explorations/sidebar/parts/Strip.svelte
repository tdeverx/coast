<!-- A sideways row that runs to the sidebar's edges, throws, and settles on a card. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { children, gap = 10, bleed = true }: { children: Snippet; gap?: number; bleed?: boolean } = $props();
  let el: HTMLElement, down = false, moved = false, last = 0, v = 0, frame = 0;
  function start(e: PointerEvent) { if (e.pointerType !== 'mouse') return; down = true; moved = false; last = e.clientX; v = 0; cancelAnimationFrame(frame); }
  function move(e: PointerEvent) { if (!down) return; const d = e.clientX - last; if (Math.abs(d) > 2 || moved) { if (!moved) { moved = true; el.style.scrollSnapType = 'none'; } el.scrollLeft -= d; v = d * .6 + v * .4; last = e.clientX; } }
  function end() { if (!down) return; down = false; const run = () => { v *= .94; el.scrollLeft -= v; if (Math.abs(v) > .4) frame = requestAnimationFrame(run); else el.style.scrollSnapType = ''; }; if (moved) run(); }
</script>
<svelte:window onpointerup={end} onpointermove={move} />
<div class="strip scroller" class:bleed bind:this={el} style:--gap={`${gap}px`} role="presentation" onpointerdown={start} onclickcapture={e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }}>{@render children()}</div>
<style>
  .strip { display: flex; gap: var(--gap); scroll-snap-type: x proximity; padding-block: 6px; margin-block: -6px; min-width: 0; }
  .bleed { margin-inline: calc(-1 * var(--hub-gutter)); padding-inline: var(--hub-gutter); scroll-padding-inline: var(--hub-gutter); }
</style>
