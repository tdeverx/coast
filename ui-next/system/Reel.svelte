<!-- NEW. One thing at a time, the whole height. Swipe, scroll, drag or use the arrow keys for the next.
     The picture moves slower than the words over it. Knows nothing about what it shows. -->
<script lang="ts">
  import type { Snippet } from 'svelte'; import ProgressiveBlur from '#lib/ui/components/ProgressiveBlur.svelte'; import { reduced } from './feel';
  type Frame = { id: string; src: string; name: string; dim?: boolean; focus?: string };
  let { frames, children, at = $bindable(0), keys = true, label }: { frames: Frame[]; children: Snippet<[number]>; at?: number; keys?: boolean; label: string } = $props();
  let list: HTMLElement, depth = $state(0), aim = 0, held = false, moved = false, y = 0, v = 0, dragging = $state(false);
  export function go(i: number) { aim = Math.max(0, Math.min(frames.length - 1, i)); list.scrollTo({ top: aim * list.clientHeight, behavior: reduced() ? 'instant' : 'smooth' }); }
  function read() { depth = list.scrollTop / list.clientHeight; at = Math.min(frames.length - 1, Math.round(depth)); }
  function key(e: KeyboardEvent) { if (!keys || (e.target as HTMLElement).closest('input, textarea, [role=radio], [role=radiogroup]')) return; const d = e.key === 'ArrowDown' || e.key === 'PageDown' ? 1 : e.key === 'ArrowUp' || e.key === 'PageUp' ? -1 : 0; if (d) { e.preventDefault(); go(at + d); } }
  // A mouse can pull it too, the way a finger does.
  function down(e: PointerEvent) { if (e.pointerType !== 'mouse' || e.button || (e.target as HTMLElement).closest('button')) return; held = true; moved = false; y = e.clientY; v = 0; }
  function move(e: PointerEvent) { if (!held) return; const d = e.clientY - y; if (!moved && Math.abs(d) < 5) return; moved = dragging = true; list.scrollTop -= d; v = d * .6 + v * .4; y = e.clientY; }
  function up() { if (!held) return; held = false; if (!moved) return; const i = Math.round(depth - Math.sign(v) * Math.min(.5, Math.abs(v) / 18)); go(i); const end = () => { dragging = false; }; if (reduced()) end(); else setTimeout(end, 520); }
</script>
<svelte:window onkeydown={key} onpointermove={move} onpointerup={up} onpointercancel={up} />
<div class="reel">
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div class="list scroller" class:dragging bind:this={list} role="region" aria-label={label} onscroll={read} onpointerdown={down}>
    {#each frames as f, i (f.id)}{@const d = Math.max(-1, Math.min(1, depth - i))}<section aria-label={f.name} inert={at !== i}>
      <img src={f.src} alt="" draggable="false" class:dim={f.dim} style:object-position={f.focus} style:transform={`translateY(${d * 34}%) scale(1.08)`} />
      {#if !f.dim}<ProgressiveBlur edge="bottom" size="58%" radius={18} steps={4} tint="black" tintOpacity={.8} />{/if}
      <div class="words" style:opacity={Math.max(0, 1 - Math.abs(d) * 1.7)}>{@render children(i)}</div></section>{/each}
  </div>
  <nav aria-label={label}>{#each frames as f, i (f.id)}<button type="button" aria-label={f.name} aria-current={at === i || undefined} onclick={() => go(i)}><i></i></button>{/each}</nav>
</div>
<style>
  .reel { position: absolute; inset: 0; overflow: hidden; background: #000; } .list { height: 100%; scroll-snap-type: y mandatory; } .dragging { scroll-snap-type: none; cursor: grabbing; user-select: none; }
  section { position: relative; height: 100%; overflow: hidden; scroll-snap-align: start; scroll-snap-stop: always; isolation: isolate; } img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; will-change: transform; } .dim { filter: brightness(.34) blur(14px); } .words { position: absolute; inset: 0; z-index: 2; }
  nav { position: absolute; z-index: 3; right: 10px; top: 50%; translate: 0 -50%; display: grid; } button { padding: 5px 8px; border: 0; background: none; cursor: pointer; } i { display: block; width: 6px; height: 6px; border-radius: 9px; background: rgb(255 255 255 / .45); transition: height var(--move), background var(--action-feedback); } [aria-current] i { height: 26px; background: #fff; }
  @media (max-width: 767px) { nav { right: 2px; } }
</style>
