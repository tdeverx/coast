<!-- NEW. A struck medal with real thickness. Turn it with a finger and it keeps the spin you gave it. -->
<script lang="ts">
  import type { Snippet } from 'svelte'; import { Spring } from './spring.svelte'; import { reduced, useMoves } from './feel';
  let { src, size = 72, progress = 1, back, hold = false, label }: { src: string; size?: number; progress?: number; back?: Snippet; hold?: boolean; label?: string } = $props();
  const moves = useMoves(), turn = new Spring(0, { response: moves.feel.response * 2.4, bounce: moves.feel.bounce }), tip = new Spring(0, moves.spring), done = $derived(progress >= 1), edge = $derived(Math.max(4, Math.round(size / 13)));
  let from = 0, y = 0, base = 0, last = 0, speed = 0, down = false;
  export function spin(turns = 2) { if (reduced()) return; turn.set(-360 * turns, { instant: true }); turn.target = 0; }
  function start(e: PointerEvent) { if (!hold) return; down = true; from = last = e.clientX; y = e.clientY; base = turn.current; speed = 0; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }
  function move(e: PointerEvent) { if (!down) return; speed = e.clientX - last; last = e.clientX; turn.set(base + (e.clientX - from) * 1.1, { instant: true }); tip.set(Math.max(-24, Math.min(24, (y - e.clientY) * .3)), { instant: true }); }
  function end() { if (!down) return; down = false; tip.target = 0; turn.target = Math.round((turn.current + speed * 14) / 180) * 180; }
</script>
<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div class="coin" class:done class:hold data-own-drag={hold || undefined} role="img" aria-label={label} tabindex={hold ? 0 : undefined} style:--s={`${size}px`} style:--e={`${edge}px`} style:--p={progress} onpointerdown={start} onpointermove={move} onpointerup={end} onpointercancel={end} onkeydown={e => { if (hold && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); turn.target = Math.round(turn.target / 180) * 180 + (e.key === 'ArrowRight' ? 180 : -180); } }}>
  <div class="solid" style:transform={hold || turn.current ? `rotateX(${tip.current}deg) rotateY(${turn.current}deg)` : undefined}>
    {#if done && (hold || turn.current)}{#each { length: edge } as _, i}<i class="edge" style:transform={`translateZ(${i - edge / 2}px)`}></i>{/each}{/if}
    <span class="side front"><i class="rim"></i><img {src} alt="" draggable="false" /><i class="shine" style:--a={`${turn.current * .9}px`}></i></span>
    {#if back && hold}<span class="side rear"><i class="rim"></i><span class="note">{@render back()}</span></span>{/if}
  </div>
</div>
<style>
  .coin { width: var(--s); height: var(--s); flex: none; perspective: calc(var(--s) * 5); border-radius: 50%; } .hold { cursor: grab; touch-action: none; } .hold:active { cursor: grabbing; }
  .solid { position: relative; width: 100%; height: 100%; transform-style: preserve-3d; } .edge { position: absolute; inset: 0; border-radius: 50%; background: linear-gradient(100deg, #6b707b, #d9dce3 30%, #8b909b 55%, #eceef2 75%, #777c87); }
  .side { position: absolute; inset: 0; border-radius: 50%; backface-visibility: hidden; } .hold .front { transform: translateZ(calc(var(--e) / 2)); } .rear { transform: rotateY(180deg) translateZ(calc(var(--e) / 2)); }
  .rim { position: absolute; inset: 0; border-radius: 50%; background: conic-gradient(#fff calc(var(--p) * 360deg), rgb(255 255 255 / .18) 0); mask: radial-gradient(closest-side, transparent 91%, #000 92.5%); transition: --p var(--move); } .done .rim { background: conic-gradient(from 210deg, #8d929d, #fff 12%, #9aa0ac 24%, #f4f6fa 40%, #7f858f 55%, #fff 70%, #a5aab5 85%, #8d929d); mask: none; box-shadow: inset 0 1px 1px #fff, inset 0 -1px 2px rgb(0 0 0 / .5); }
  img { position: absolute; inset: 9%; width: 82%; height: 82%; border-radius: 50%; object-fit: cover; box-shadow: 0 0 0 1px rgb(0 0 0 / .35), 0 1px 1px 1px rgb(255 255 255 / .4); } .coin:not(.done) img { inset: 13%; width: 74%; height: 74%; filter: saturate(.25) brightness(.75); box-shadow: none; }
  .shine { position: absolute; inset: 9%; border-radius: 50%; overflow: hidden; background: radial-gradient(110% 70% at 50% -6%, rgb(255 255 255 / .55), rgb(255 255 255 / .1) 47%, transparent 49%), radial-gradient(80% 40% at 50% 112%, rgb(255 255 255 / .28), transparent); } .coin:not(.done) .shine { inset: 13%; opacity: .35; }
  .shine::after { content: ''; position: absolute; inset: -20%; background: linear-gradient(115deg, transparent 42%, rgb(255 255 255 / .6) 50%, transparent 58%); translate: var(--a) 0; opacity: .5; } .coin:not(.done) .shine::after { display: none; }
  .note { position: absolute; inset: 9%; border-radius: 50%; display: grid; place-items: center; align-content: center; gap: 4px; text-align: center; color: #2b2f38; background: radial-gradient(circle at 35% 20%, #fbfcfe, #c6cad3 60%, #9ea4af); box-shadow: inset 0 2px 5px rgb(0 0 0 / .35); text-shadow: 0 1px 0 rgb(255 255 255 / .8); font: 700 12px/16px var(--font-sans); }
</style>
