<!-- A dashboard gauge. The needle has weight: it overshoots, then settles. With a scrub it can be turned by hand
     and drops into the nearest notch; without one it only reads. -->
<script lang="ts" module>
  export type GaugeLabel = { v: number; text: string };
</script>
<script lang="ts">
  import { untrack, type Snippet } from 'svelte'; import { Spring } from '../../../system/spring.svelte'; import { reduced, useMoves } from '../../../system/feel';
  import { needle, polar, arc } from './needle'; import { clamp } from './scale'; import { scrubbing, type Scrub } from './scrub.svelte';
  let { value, from, to, red, redLabel, labels, minor = 0, notches = [], sweep = 128, scrub, label, said, wait = 0, children }: { value: number; from: number; to: number; red?: [number, number]; redLabel?: string; labels: GaugeLabel[]; minor?: number; notches?: number[]; sweep?: number; scrub?: Scrub; label: string; said: string; wait?: number; children?: Snippet } = $props();
  const moves = useMoves(); let size = $state(300);
  const c = $derived(size / 2), track = $derived(c - 17), small = $derived(size < 200);
  const deg = (v: number) => (clamp(v, from, to) - from) / (to - from) * sweep * 2 - sweep;
  const hand = new Spring(untrack(() => -sweep), untrack(() => needle(moves))); let on = $state(false);
  // Turn the key: every needle sweeps its whole face once, then comes back to read.
  $effect(() => { const far = untrack(() => sweep); if (reduced()) { on = true; return; } const a = setTimeout(() => hand.set(far), 120 + wait), b = setTimeout(() => on = true, 560 + wait); return () => { clearTimeout(a); clearTimeout(b); }; });
  $effect(() => { const d = deg(value); if (on) untrack(() => hand.set(d, { instant: reduced() })); });
  const steps = $derived(minor ? Array.from({ length: Math.round((to - from) / minor) + 1 }, (_, i) => from + i * minor) : []);
  const isLabel = (v: number) => labels.some(l => Math.abs(l.v - v) < 1e-6), hot = (v: number) => !!red && v >= red[0] - 1e-6 && v <= red[1] + 1e-6;
  const find = (x: number, y: number) => { const dx = x - c, dy = y - c; if (Math.hypot(dx, dy) < c * .2) return scrub!.at; const a = clamp(Math.atan2(dx, -dy) * 180 / Math.PI, -sweep, sweep); let best = 0; notches.forEach((n, i) => { if (Math.abs(deg(n) - a) < Math.abs(deg(notches[best]) - a)) best = i; }); return best; };
  const at = $derived(notches.reduce((b, n, i) => Math.abs(n - value) < Math.abs(notches[b] - value) ? i : b, 0));
  const touch = (n: HTMLElement) => scrub ? scrubbing({ scrub, count: () => notches.length, find, step: (f, key) => f + (/(Right|Up)$/.test(key) ? 1 : -1) })(n) : undefined;
  const live = $derived(scrub ? { role: 'slider', tabindex: 0, 'aria-valuemin': 0, 'aria-valuemax': notches.length - 1, 'aria-valuenow': at, 'aria-valuetext': said } : { role: 'img' });
</script>
<div class="gauge" class:small bind:clientWidth={size}>
  <div class="plot" class:turns={!!scrub} {...live} aria-label={scrub ? label : `${label}, ${said}`} style:touch-action={scrub ? 'none' : 'auto'} {@attach touch}>
    <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <path class="track" d={arc(c, -sweep, sweep, track)} />
      {#if red}<path class="red" d={arc(c, deg(red[0]), deg(red[1]), track)} />{/if}
      {#each steps as v}{@const a = deg(v)}{@const p = polar(c, a, track - 5)}{@const q = polar(c, a, track - (isLabel(v) ? 15 : 10))}<line class="tick" class:long={isLabel(v)} class:hot={hot(v)} x1={p.x} y1={p.y} x2={q.x} y2={q.y} />{/each}
      {#each notches as v, i}{@const p = polar(c, deg(v), track)}<circle class="notch" class:past={i <= at} class:hot={hot(v)} cx={p.x} cy={p.y} r={small ? 3 : 4.5} />{/each}
      {#each labels as l}{@const p = polar(c, deg(l.v) + (sweep < 90 ? Math.sign(deg(l.v)) * 17 : 0), track - (sweep < 90 ? 12 : small ? 25 : 32))}<text class:hot={hot(l.v)} x={p.x} y={p.y}>{l.text}</text>{/each}
      {#if red && redLabel}{@const p = polar(c, deg(red[0]) + 0, track - (small ? 26 : 58))}<text class="hot name" x={p.x} y={p.y}>{redLabel}</text>{/if}
    </svg>
    <div class="centre">{@render children?.()}</div>
    <span class="hand" style:rotate={`${hand.current}deg`} style:--reach={`${track - (small ? 12 : 18)}px`}><i></i></span><span class="cap"></span><span class="glare"></span>
  </div>
</div>
<style>
  .gauge { width: 100%; min-width: 0; } .gauge .plot { aspect-ratio: 1; border-radius: 50%; cursor: default; background: radial-gradient(circle at 50% 38%, #1d212c, #0a0c12 62%, #050609); box-shadow: 0 0 0 1px rgb(0 0 0 / .7), 0 0 0 5px #1a1d26, 0 0 0 6px rgb(255 255 255 / .22), 0 14px 34px rgb(0 0 0 / .55), inset 0 10px 26px rgb(0 0 0 / .85), inset 0 -1px 1px rgb(255 255 255 / .16); } .gauge .turns { cursor: grab; } .turns:active { cursor: grabbing; }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; fill: none; overflow: visible; } .track { stroke: rgb(255 255 255 / .13); stroke-width: 5; stroke-linecap: round; } .red { stroke: #f0564a; stroke-width: 5; stroke-linecap: round; }
  .tick { stroke: rgb(255 255 255 / .42); stroke-width: 1.5; stroke-linecap: round; } .tick.long { stroke: #fff; stroke-width: 2.5; } .tick.hot { stroke: #ff8379; }
  text { fill: #fff; font: 750 15px/1 var(--chart-family); text-anchor: middle; dominant-baseline: central; } .small text { font-size: 12px; } text.hot { fill: #ff9a91; } text.name { font-size: 12px; }
  .notch { fill: #0b0d13; stroke: rgb(255 255 255 / .6); stroke-width: 2; transition: fill .16s, stroke .16s; } .notch.past { fill: #fff; stroke: #fff; } .notch.past.hot { fill: #ff9a91; stroke: #ff9a91; }
  .hand { position: absolute; left: 50%; top: 50%; width: 0; height: 0; filter: drop-shadow(0 5px 4px rgb(0 0 0 / .6)); pointer-events: none; } .hand i { position: absolute; bottom: -16px; left: -3.5px; width: 7px; height: calc(var(--reach) + 16px); background: linear-gradient(90deg, #fff 50%, #c9d2ea 50%); clip-path: polygon(34% 0, 66% 0, 100% 100%, 0 100%); }
  .cap { position: absolute; left: 50%; top: 50%; width: 13%; min-width: 22px; aspect-ratio: 1; translate: -50% -50%; border-radius: 50%; background: radial-gradient(circle at 42% 30%, #565d6d, #22252f 58%, #14161d); box-shadow: 0 3px 8px rgb(0 0 0 / .7), inset 0 1px 1px rgb(255 255 255 / .35); pointer-events: none; }
  .glare { position: absolute; inset: 2%; border-radius: 50%; background: linear-gradient(rgb(255 255 255 / .09), transparent 42%); clip-path: ellipse(48% 34% at 50% 14%); pointer-events: none; }
  .centre { position: absolute; inset: 62% 20% 6%; display: grid; place-items: center; align-content: start; gap: 6px; text-align: center; pointer-events: none; }
</style>
