<!-- A ranking with time under your finger. Rows overtake each other as the months go by. -->
<script lang="ts" module>
  export type Racer = { id: string; name: string; note?: string; art: string; look?: string };
  export type Lap = { tick: string; name: string; values: number[] };
</script>
<script lang="ts">
  import Roll from './Roll.svelte'; import Lens from './Lens.svelte'; import { scrubbing, type Scrub } from './scrub.svelte'; import { count, clamp } from './scale';
  let { racers, laps, total, scrub, show = 6, format = count, label }: { racers: Racer[]; laps: Lap[]; total: number[]; scrub: Scrub; show?: number; format?: (v: number) => string; label: string } = $props();
  let width = $state(700); const row = 52;
  const at = $derived(scrub.at), values = $derived(at === null ? total : laps[at].values), most = $derived(Math.max(1, ...values));
  const order = $derived(values.map((v, i) => ({ v, i })).sort((a, b) => b.v - a.v || a.i - b.i)), rank = $derived(racers.map((_, i) => order.findIndex(o => o.i === i)));
  const sums = $derived(laps.map(l => l.values.reduce((a, b) => a + b, 0))), high = $derived(Math.max(1, ...sums)), slot = $derived(width / laps.length);
  const find = (x: number) => clamp(Math.floor(x / slot), 0, laps.length - 1);
</script>
<div bind:clientWidth={width}>
  <ol style:height={`${show * row}px`}>
    {#each racers as r, i (r.id)}{@const k = rank[i]}{@const seen = k < show && values[i] > 0}
      <li style:transform={`translateY(${Math.min(k, show) * row}px)`} class:seen style:z-index={k === 0 ? 2 : 1} aria-hidden={!seen}>
        <span class="art"><img src={r.art} alt="" draggable="false" style:filter={r.look} /></span>
        <span class="lane"><span class="names"><b>{r.name}</b>{#if r.note}<em>{r.note}</em>{/if}</span><span class="bar" class:first={k === 0} style:width={`${values[i] / most * 100}%`}></span></span>
        <strong><Roll value={format(values[i])} /></strong></li>{/each}
  </ol>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="plot" role="slider" tabindex="0" aria-label={label} aria-valuemin="1" aria-valuemax={laps.length} aria-valuenow={(at ?? 0) + 1} aria-valuetext={at === null ? 'All of it' : `${laps[at].name}: ${racers[order[0].i].name} first`} {@attach scrubbing({ scrub, count: () => laps.length, find })}>
    {#each sums as s, i}<i class:back={at !== null && at !== i} class:on={at === i} style:left={`${i * slot + Math.min(6, slot * .12)}px`} style:width={`${slot - 2 * Math.min(6, slot * .12)}px`} style:height={`${Math.max(3, s / high * 44)}px`}></i>{/each}
    <div class="axis">{#each laps as l, i}<span style:left={`${(i + .5) * slot}px`} style:opacity={at !== null && Math.abs(at - i) * slot < 44 ? 0 : 1}>{slot < 34 ? l.tick.slice(0, 1) : l.tick}</span>{/each}<Lens x={at === null ? 0 : (at + .5) * slot} label={at === null ? '' : laps[at].name} show={at !== null} min={0} max={width} /></div>
  </div>
</div>
<style>
  ol { position: relative; list-style: none; margin: 0 0 12px; padding: 0; overflow: hidden; } li { position: absolute; inset-inline: 0; height: 44px; display: grid; grid-template-columns: 44px minmax(0, 1fr) 64px; gap: 12px; align-items: center; opacity: 0; transition: transform var(--move), opacity .25s; } .seen { opacity: 1; }
  .art { position: relative; width: 44px; height: 44px; border-radius: 10px; overflow: hidden; } .art::after { content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: var(--chart-art-edge); } img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .lane { display: grid; gap: 6px; min-width: 0; } .names { display: flex; gap: 8px; align-items: baseline; min-width: 0; } b { font: var(--chart-label); white-space: nowrap; } em { font: var(--chart-tick); font-style: normal; color: var(--chart-quiet); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .bar { height: 10px; min-width: 4px; border-radius: 99px; background: color-mix(in srgb, var(--chart-mark) 58%, #10131c); transition: width var(--move), background .3s; } .first { background: var(--chart-mark); } strong { font: var(--chart-label); font-weight: 750; text-align: end; }
  .plot { height: 84px; } i { position: absolute; bottom: 38px; border-radius: 6px; background: rgb(255 255 255 / .3); transition: opacity .16s, background .16s; } .on { background: #fff; } .axis { position: absolute; inset: auto 0 0; }
</style>
