<!-- An award you can pick up. Metal rim, enamel picture, and its story engraved on the back.
     The outline says what kind of thing it was for, so it never depends on colour. Until it is earned the picture fills from the bottom. -->
<script lang="ts" module>
  export type Shape = 'round' | 'scallop' | 'hex' | 'soft';
  const reach = (s: Shape, a: number) => s === 'scallop' ? 45.5 + 3.6 * Math.cos(a * 12) : s === 'hex' ? 16 + 33 * Math.cos(Math.PI / 6) / Math.cos((a % (Math.PI / 3)) - Math.PI / 6) : s === 'soft' ? 46 / (Math.abs(Math.cos(a)) ** 5 + Math.abs(Math.sin(a)) ** 5) ** .2 : 48.5;
  const path = (s: Shape) => 'M' + Array.from({ length: 180 }, (_, i) => { const a = i * Math.PI / 90, k = reach(s, a); return `${(50 + Math.sin(a) * k).toFixed(2)} ${(50 - Math.cos(a) * k).toFixed(2)}`; }).join('L') + 'Z';
  export const outlines = Object.fromEntries((['round', 'scallop', 'hex', 'soft'] as Shape[]).map(s => [s, path(s)])) as Record<Shape, string>;
  const masks = Object.fromEntries(Object.entries(outlines).map(([s, d]) => [s, `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="${d}"/></svg>`)}")`])) as Record<Shape, string>;
</script>
<script lang="ts">
  import { untrack, type Snippet } from 'svelte'; import { Spring } from '../../../system/spring.svelte'; import { reduced, useMoves } from '../../../system/feel';
  let { art, shape = 'round', progress = 1, count = 1, size = '100%', turn = false, held = false, label, back }: { art: string; shape?: Shape; progress?: number; count?: number; size?: string; turn?: boolean; held?: boolean; label?: string; back?: Snippet } = $props();
  const moves = useMoves(), done = $derived(progress >= 1);
  const tilt = new Spring(untrack(() => ({ x: 0, y: turn && !reduced() ? -400 : 0 })), untrack(() => ({ response: moves.spring.response * 2.2, bounce: .24 })));
  $effect(() => { if (turn) untrack(() => tilt.set({ x: 0, y: 0 }, { instant: reduced() })); });
  let node: HTMLElement, from = { x: 0, y: 0, a: 0, b: 0 }, grabbed = $state(false), speed = 0, seen = 0, moved = 0;
  const down = (e: PointerEvent) => { if (!held) return; grabbed = true; moved = 0; node.setPointerCapture(e.pointerId); from = { x: e.clientX, y: e.clientY, a: tilt.current.y, b: tilt.current.x }; speed = 0; seen = e.timeStamp; };
  function move(e: PointerEvent) {
    if (!held) return; const b = node.getBoundingClientRect();
    if (grabbed) { const y = from.a + (e.clientX - from.x) / b.width * 200, dt = Math.max(1, e.timeStamp - seen); speed = speed * .5 + (y - tilt.current.y) / dt * .5; seen = e.timeStamp; moved = Math.max(moved, Math.abs(e.clientX - from.x)); tilt.set({ x: Math.max(-40, Math.min(40, from.b - (e.clientY - from.y) / b.height * 90)), y }, { instant: true }); }
    else if (e.pointerType === 'mouse' && !reduced()) { const side = Math.round(tilt.target.y / 180) * 180; tilt.set({ x: -((e.clientY - b.top) / b.height - .5) * 26, y: side + ((e.clientX - b.left) / b.width - .5) * 34 }); }
  }
  const flip = () => tilt.set({ x: 0, y: (Math.round(tilt.target.y / 180) + 1) * 180 }, { instant: reduced() });
  const up = () => { if (!grabbed) return; grabbed = false; if (moved < 5) flip(); else tilt.set({ x: 0, y: Math.round((tilt.current.y + speed * 260) / 180) * 180 }, { instant: reduced() }); };
  const rest = () => { if (!grabbed) tilt.set({ x: 0, y: Math.round(tilt.target.y / 180) * 180 }, { instant: reduced() }); };
  const facing = $derived(Math.cos(tilt.current.y * Math.PI / 180) >= 0), light = $derived(50 + Math.sin(tilt.current.y * Math.PI / 180) * 90);
  const live = $derived(held ? { role: 'button', tabindex: 0 } : { role: 'img' });
</script>
<!-- svelte-ignore a11y_no_static_element_interactions -->
<span class="award" class:done class:held class:grabbed bind:this={node} {...live} aria-label={label ?? `${Math.round(progress * 100)}%`} style:--s={size} style:--shape={masks[shape]} style:--l={`${light}%`} style:--t={`${50 + tilt.current.x * 2}%`} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onpointerleave={rest} onkeydown={e => { if (held && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); flip(); } }}>
  <span class="body" style:transform={`rotateX(${tilt.current.x}deg) rotateY(${tilt.current.y}deg)`}>
    {#if held && done}{#each Array(7) as _, i}<i class="edge" style:transform={`translateZ(${(i - 3) * 1.6}px)`}></i>{/each}{/if}
    <span class="front" class:away={!facing}>{#if done}<i class="metal"></i><i class="groove"></i>{/if}<span class="enamel"><img src={art} alt="" draggable="false" />{#if !done}<img class="lit" src={art} alt="" draggable="false" style:clip-path={`inset(${(1 - Math.max(0, progress)) * 100}% 0 0)`} />{/if}<i class="shine"></i></span>{#if !done}<svg viewBox="0 0 100 100" aria-hidden="true"><path d={outlines[shape]} /><path class="so-far" d={outlines[shape]} pathLength="1" style:stroke-dasharray={`${progress} 1`} style:opacity={progress ? 1 : 0} /></svg>{/if}</span>
    {#if held}<span class="rear" class:away={facing}><i class="metal"></i><i class="well"></i><span class="story">{@render back?.()}</span></span>{/if}
  </span>
  {#if count > 1}<b class="times">{count}×</b>{/if}
</span>
<style>
  .award { position: relative; display: block; width: var(--s); aspect-ratio: 1; flex: none; container-type: inline-size; outline: none; } .held { perspective: 900px; cursor: grab; touch-action: pan-y; user-select: none; -webkit-user-select: none; } .grabbed { cursor: grabbing; } .held:focus-visible { outline: 2px solid var(--chart-mark, #fff); outline-offset: 8px; border-radius: 24px; }
  .body, .front, .rear, .edge, .metal, .enamel, .well, .groove { position: absolute; inset: 0; } .body { transform-style: preserve-3d; } .done .body { filter: drop-shadow(0 3cqw 4cqw rgb(0 0 0 / .5)); } .held .body { filter: none; } .away { visibility: hidden; }
  .front { transform: translateZ(0); } .held .front { transform: translateZ(7px); } .rear { transform: rotateY(180deg) translateZ(7px); }
  .metal, .edge, .enamel, .well, .groove { mask: var(--shape) center / 100% 100% no-repeat; } .edge { background: linear-gradient(90deg, #4c515d, #aeb4c2 50%, #4c515d); }
  .metal { background: radial-gradient(60% 60% at var(--l) var(--t), rgb(255 255 255 / .75), transparent 70%), conic-gradient(from 210deg, #868c99, #f6f8fc 12%, #99a0ae 24%, #eef1f7 40%, #7d8491 55%, #fbfcff 70%, #a0a7b5 85%, #868c99); }
  .groove { inset: 7.4%; background: linear-gradient(rgb(20 23 31 / .95), rgb(60 66 80 / .7)); }
  .enamel { inset: 8.9%; } img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; } .award:not(.done) .enamel { inset: 7%; } .award:not(.done) img:not(.lit) { filter: grayscale(1) brightness(.42); } .lit { transition: clip-path var(--move); }
  .shine { position: absolute; inset: 0; background: radial-gradient(75% 55% at var(--l) calc(var(--t) - 44%), rgb(255 255 255 / .62), rgb(255 255 255 / .1) 62%, transparent 64%), linear-gradient(transparent 70%, rgb(0 0 0 / .3)); } .award:not(.done) .shine { opacity: .35; }
  .done .enamel { filter: drop-shadow(0 0 .5cqw rgb(0 0 0 / .8)); }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; fill: none; overflow: visible; stroke: rgb(255 255 255 / .2); stroke-width: 3; } .so-far { stroke: #fff; stroke-linecap: round; transition: stroke-dasharray var(--move); }
  .well { inset: 6%; background: radial-gradient(60% 60% at calc(100% - var(--l)) var(--t), rgb(255 255 255 / .4), transparent 75%), linear-gradient(#a3a9b7, #c9ceda 60%, #9ba1af); } .story { position: absolute; inset: 20%; display: grid; place-content: center; gap: 4px; text-align: center; color: #252a35; text-shadow: 0 1px 0 rgb(255 255 255 / .55); font: 700 13px/17px var(--chart-family, inherit); }
  .times { position: absolute; right: -2%; bottom: -2%; min-width: 24px; height: 22px; padding-inline: 7px; border-radius: 99px; display: grid; place-items: center; background: #f4f6fb; color: #10131b; font: 800 12px/1 var(--chart-family, inherit); box-shadow: 0 2px 6px rgb(0 0 0 / .5); z-index: 2; }
</style>
