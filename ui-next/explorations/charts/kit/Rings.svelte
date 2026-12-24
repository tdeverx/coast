<!-- A habit drawn as tree rings. Every week adds one: a full week a wide ring, a quiet week a thin one.
     It cannot break or go back to nothing, it only grows. -->
<script lang="ts">
  import { Spring } from '../../../system/spring.svelte'; import { reduced } from '../../../system/feel'; import { scrubbing, type Scrub } from './scrub.svelte'; import { polar } from './needle';
  let { values, name, scrub, said, label, tint = '#f0b06a', marks = [] }: { values: number[]; name: (i: number) => string; scrub: Scrub; said: (i: number) => string; label: string; tint?: string; marks?: { at: number; text: string }[] } = $props();
  let size = $state(380); const c = $derived(size / 2), most = $derived(Math.max(1e-6, ...values)), at = $derived(scrub.at);
  // A quiet week still takes a sliver, so the count of rings is always the count of weeks.
  const edge = $derived.by(() => { const w = values.map(v => .32 + (v / most) ** .8), all = w.reduce((a, b) => a + b, 0) || 1, k = Math.min((c - 8 - c * .05) / all, c * .09); let r = c * .05; return w.map(x => { const a = r; r += x * k; return { a, b: r, m: (a + r) / 2 }; }); });
  const wob = (r: number, t: number) => r * (1 + .028 * Math.sin(t * 3 + .8) + .017 * Math.sin(t * 5 + 2 + r * .012) + .008 * Math.sin(t * 9 + r * .05));
  const loop = (r: number) => 'M' + Array.from({ length: 72 }, (_, i) => { const p = polar(c, i * 5, wob(r, i * 5 * Math.PI / 180)); return `${p.x.toFixed(1)} ${p.y.toFixed(1)}`; }).join('L') + 'Z';
  const grown = new Spring<number>(0, { response: 1.8, bounce: 0 }); $effect(() => { grown.set(1, { instant: reduced() }); });
  const upto = $derived(grown.current * values.length);
  const find = (x: number, y: number) => { const dx = x - c, dy = y - c, t = Math.atan2(dx, -dy), r = Math.hypot(dx, dy) / (wob(100, t) / 100); if (r > (edge.at(-1)?.b ?? 0) + 14) return null; let best = 0; edge.forEach((e, i) => { if (Math.abs(e.m - r) < Math.abs(edge[best].m - r)) best = i; }); return best; };
  const spot = $derived(at === null ? null : polar(c, 90, wob(edge[at].m, Math.PI / 2)));
</script>
<div class="tree" bind:clientWidth={size}>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="plot" style:--tint={tint} role="slider" tabindex="0" aria-label={label} aria-valuemin="1" aria-valuemax={values.length} aria-valuenow={(at ?? values.length - 1) + 1} aria-valuetext={said(at ?? values.length - 1)} {@attach scrubbing({ scrub, count: () => values.length, find })}>
    <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      {#if edge.length}<path class="bark" d={loop(edge[Math.min(edge.length - 1, Math.max(0, Math.ceil(upto) - 1))].b + 4)} />{/if}
      {#each edge as e, i}{#if i < upto}<path d={loop(e.m)} class:quiet={!values[i]} style:stroke-width={Math.max(.8, e.b - e.a - (e.b - e.a > 3 ? 1.6 : .5))} style:opacity={(at === null ? 1 : at === i ? 1 : .38) * (values[i] ? .34 + .66 * (values[i] / most) ** .8 : .5)} class:lit={at === i} />{/if}{/each}
      <circle class="heart" cx={c} cy={c} r={c * .035} />
      {#if at === null}{#each marks as m}{#if m.at < upto && edge[m.at]}{@const p = polar(c, 0, wob(edge[m.at].b, 0))}<text x={p.x} y={p.y}>{m.text}</text>{/if}{/each}{/if}
      {#if spot}<line x1={c} y1={c} x2={spot.x} y2={spot.y} />{/if}
    </svg>
    {#if spot && at !== null}<span class="lens" style:left={`${spot.x}px`} style:top={`${spot.y}px`}>{name(at)}</span>{/if}
  </div>
</div>
<style>
  .tree { width: 100%; max-width: 430px; margin-inline: auto; } .tree .plot { aspect-ratio: 1; border-radius: 50%; } svg { position: absolute; inset: 0; width: 100%; height: 100%; fill: none; overflow: visible; } path { stroke: var(--tint); stroke-linejoin: round; transition: opacity .16s; } .bark { fill: color-mix(in srgb, var(--tint) 20%, #140d09); stroke: color-mix(in srgb, var(--tint) 34%, #0c0705); stroke-width: 5; } .quiet { stroke: #fff; opacity: .3; } .lit { stroke: #fff; } .heart { fill: var(--tint); } line { stroke: rgb(255 255 255 / .55); stroke-width: 1.5; }
  text { fill: #fff; font: 700 12px/1 var(--chart-family); text-anchor: middle; dominant-baseline: central; paint-order: stroke; stroke: #0b0d13; stroke-width: 6px; stroke-linejoin: round; }
  .lens { position: absolute; z-index: 2; translate: -50% -50%; height: 28px; padding-inline: 12px; border-radius: 99px; display: grid; place-items: center; white-space: nowrap; font: 750 12px/16px var(--chart-family); color: #fff; background: rgb(20 23 32 / .72); backdrop-filter: blur(6px) saturate(1.4); box-shadow: var(--chart-glass-edge), 0 4px 14px rgb(0 0 0 / .4); pointer-events: none; }
</style>
