<!-- A day as a clock face. Turn it: the lens clicks from hour to hour and the arms say how much. -->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte'; import { Spring } from '../../../system/spring.svelte';
  import { scrubbing, type Scrub } from './scrub.svelte'; import { ticks, minutes } from './scale'; import { reduced, useMoves } from '../../shared/feel';
  let { values, names, marks, scrub, format = minutes, label, hub }: { values: number[]; names: string[]; marks: Record<number, string>; scrub: Scrub; format?: (v: number) => string; label: string; hub?: Snippet<[number]> } = $props();
  const moves = useMoves(), n = $derived(values.length);
  let size = $state(420), ready = $state(false);
  $effect(() => { const t = setTimeout(() => ready = true, 80); return () => clearTimeout(t); });
  const R = $derived(size / 2), face = $derived(R * .5), base = $derived(R * .6), reach = $derived(R - base - 2);
  const scale = $derived(ticks(Math.max(...values), 'minutes', 2));
  const peak = $derived(values.indexOf(Math.max(...values)));
  const seat = $derived(scrub.at ?? peak);
  const turn = new Spring(untrack(() => peak * 360 / 24), untrack(() => moves.spring));
  // Always the short way round.
  $effect(() => { const to = seat * 360 / n; untrack(() => { const from = turn.target, d = ((to - from) % 360 + 540) % 360 - 180; turn.set(from + d, { instant: reduced() }); }); });
  const on = (deg: number, r: number) => ({ x: R + Math.sin(deg * Math.PI / 180) * r, y: R - Math.cos(deg * Math.PI / 180) * r });
  const find = (x: number, y: number) => { const dx = x - R, dy = y - R; if (Math.hypot(dx, dy) < R * .16) return scrub.at; return Math.round(((Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360) / (360 / n)) % n; };
  const lens = $derived(on(turn.current, face * .8));
</script>
<div class="dial" bind:clientWidth={size}>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="plot" style:height={`${size}px`} style:touch-action="none" role="slider" tabindex="0" aria-label={label} aria-valuemin="0" aria-valuemax={n - 1} aria-valuenow={seat} aria-valuetext={`${names[seat]}, ${format(values[seat])}`} {@attach scrubbing({ scrub, count: () => n, find, step: (from, key) => (from + (/(Right|Down)$/.test(key) ? 1 : n - 1)) % n })}>
    <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      {#each scale.steps as t (t)}<circle cx={R} cy={R} r={base + t / scale.top * reach} />{/each}
      <circle class="face" cx={R} cy={R} r={base - 8} />
    </svg>
    {#each values as v, i}
      <span class="arm" class:lit={i === seat} class:back={scrub.at !== null && i !== seat} style:rotate={`${i * 360 / n}deg`} style:--base={`${base}px`}>
        <i style:height={`${ready ? Math.max(v ? 8 : 3, v / scale.top * reach) : 3}px`} class:nil={!v} style:--i={i}></i></span>
      {#if marks[i]}{@const p = on(i * 360 / n, face * .8)}<span class="hour" style:left={`${p.x}px`} style:top={`${p.y}px`} style:opacity={Math.hypot(p.x - lens.x, p.y - lens.y) < 34 ? 0 : 1}>{marks[i]}</span>{:else}{@const p = on(i * 360 / n, face * .8)}<span class="tick" style:left={`${p.x}px`} style:top={`${p.y}px`} style:opacity={Math.hypot(p.x - lens.x, p.y - lens.y) < 30 ? 0 : 1}></span>{/if}
    {/each}
    {#each scale.steps.slice(-1) as t}{@const p = on(94, base + t / scale.top * reach)}<span class="reading" style:left={`${p.x}px`} style:top={`${p.y}px`}>{format(t)}</span>{/each}
    {#if hub}<div class="hub" style:width={`${face * .98}px`}>{@render hub(seat)}</div>{/if}
    <span class="lens" style:transform={`translate(-50%, -50%) translate(${lens.x}px, ${lens.y}px)`}>{names[seat]}</span>
  </div>
</div>
<style>
  .dial { width: 100%; max-width: 440px; margin-inline: auto; } .plot { border-radius: 50%; }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; fill: none; stroke: var(--chart-hair); overflow: visible; } .face { fill: rgb(255 255 255 / .035); stroke: rgb(255 255 255 / .14); }
  .arm { position: absolute; left: 50%; top: 50%; width: 0; height: 0; transition: opacity .16s; }
  .arm i { position: absolute; bottom: var(--base); left: 0; translate: -50% 0; width: 13px; border-radius: 99px; background: color-mix(in srgb, var(--chart-mark) 62%, #10131c); transition: height var(--move), background .2s; transition-delay: calc(var(--i) * var(--step) * .3), 0s; } .arm.lit i { background: var(--chart-mark); } .arm i.nil { width: 3px; background: rgb(255 255 255 / .25); }
  .hour, .tick, .reading { position: absolute; translate: -50% -50%; color: var(--chart-quiet); transition: opacity .16s; white-space: nowrap; } .tick { width: 3px; height: 3px; border-radius: 9px; background: rgb(255 255 255 / .28); } .reading { font-size: 11px; background: rgb(15 17 23 / .9); border-radius: 9px; padding-inline: 4px; pointer-events: none; }
  .hub { position: absolute; left: 50%; top: 50%; translate: -50% -50%; aspect-ratio: 1; border-radius: 50%; overflow: hidden; pointer-events: none; }
  .lens { position: absolute; left: 0; top: 0; z-index: 2; height: 32px; min-width: 56px; padding-inline: 12px; border-radius: 99px; display: grid; place-items: center; white-space: nowrap; font: 750 12px/16px var(--chart-family); color: #fff; background: rgb(255 255 255 / .16); backdrop-filter: blur(6px) saturate(1.4); box-shadow: var(--chart-glass-edge), 0 4px 14px rgb(0 0 0 / .4); pointer-events: none; }
  @container (max-width: 420px) { .arm i { width: 9px; } }
</style>
