<!-- Stacked columns on a real time axis. Changing range zooms the axis: a week is the end of
     the month, and a month opens out of its own column in the year. -->
<script lang="ts" module>
  export type Column = { id: string; from: number; to: number; tick: string; name: string; parts: number[] };
  export type Level = { id: string; from: number; to: number; columns: Column[]; every?: number; usual?: number };
</script>
<script lang="ts">
  import { fade } from 'svelte/transition';
  import { scrubbing, type Scrub } from './scrub.svelte'; import { ticks, minutes } from './scale'; import Lens from './Lens.svelte'; import { useMoves } from '../../shared/feel';
  let { levels, level, colours, only = null, scrub, height = 240, format = minutes, kind = 'minutes', label }: { levels: Level[]; level: string; colours: string[]; only?: number | null; scrub: Scrub; height?: number; format?: (v: number) => string; kind?: 'minutes' | 'count'; label: string } = $props();
  const moves = useMoves(); let outer = $state(700), ready = $state(false);
  $effect(() => { const t = setTimeout(() => ready = true, 60); return () => clearTimeout(t); });
  const gutter = 40, width = $derived(outer - gutter);
  const now = $derived(levels.find(l => l.id === level)!), span = $derived(now.to - now.from);
  const sum = (c: Column) => only === null ? c.parts.reduce((a, b) => a + b, 0) : c.parts[only];
  const scale = $derived(ticks(Math.max(...now.columns.map(sum), now.usual ?? 0), kind));
  const pct = (t: number) => (t - now.from) / span * 100;
  const mid = (c: Column) => (pct(c.from) + pct(c.to)) / 200 * width;
  const chosen = $derived(scrub.at === null ? null : now.columns[scrub.at]);
  const every = $derived(now.every && width < 520 ? now.every * 2 : now.every ?? 1);
  const find = (x: number) => { const i = now.columns.findIndex(c => pct(c.to) / 100 * width >= x); return i < 0 ? now.columns.length - 1 : i; };
</script>
<div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="plot" style:height={`${height}px`} bind:clientWidth={outer} role="slider" tabindex="0" aria-label={label} aria-valuemin="1" aria-valuemax={now.columns.length} aria-valuenow={(scrub.at ?? now.columns.length - 1) + 1} aria-valuetext={chosen ? `${chosen.name}, ${format(sum(chosen))}` : 'Nothing chosen'} {@attach scrubbing({ scrub, count: () => now.columns.length, find })}>
    {#each scale.steps as t (t)}<div class="grid" style:bottom={`${t / scale.top * 100}%`} transition:fade={{ duration: moves.duration * .5 }}><span>{format(t)}</span></div>{/each}
    <div class="grid" style:bottom="0"></div>
    <div class="clip" style:right={`${gutter}px`}>
      {#each levels as l (l.id)}{#each l.columns as c, i (c.id)}
        {@const w = pct(c.to) - pct(c.from)}
        {@const here = l.id === level}
        <div class="column" class:away={!here} class:back={here && chosen && chosen !== c} style:left={`${pct(c.from)}%`} style:width={`${w}%`} style:--i={here ? i : 0}>
          <div class="stack" style:--gap={now.columns.length > 20 && width < 520 ? '2px' : now.columns.length > 20 ? '4px' : '10px'}>
            {#each c.parts as v, p}{@const under = only === null ? c.parts.slice(0, p).reduce((a, b) => a + b, 0) : 0}{@const shown = only === null || only === p ? v : 0}
              <i style:--c={colours[p]} style:bottom={ready ? `${under / scale.top * 100}%` : '0'} style:height={ready && shown ? `max(2px, calc(${shown / scale.top * 100}% - var(--chart-seam)))` : '0'}></i>{/each}
          </div>
        </div>{/each}{/each}
    </div>
    {#if now.usual && ready}<div class="reference" style:right={`${gutter}px`} style:bottom={`${now.usual / scale.top * 100}%`} style:opacity={only === null && !chosen ? 1 : only === null ? .35 : 0}><span>Usual {format(now.usual)}</span></div>{/if}
  </div>
  <div class="axis" aria-hidden="true">
    {#key level}{#each now.columns as c, i}{#if (now.columns.length - 1 - i) % every === 0}<span in:fade={{ duration: moves.duration, delay: 80 }} style:left={`${mid(c)}px`} style:opacity={chosen && Math.abs(mid(chosen) - mid(c)) < 46 ? 0 : 1}>{c.tick}</span>{/if}{/each}{/key}
    <Lens x={chosen ? mid(chosen) : 0} label={chosen?.name ?? ''} show={!!chosen} min={0} max={outer} />
  </div>
</div>
<style>
  .clip { position: absolute; inset: 0; overflow: hidden; overflow: clip; border-radius: 8px; }
  .column { position: absolute; inset-block: 0; transition: left var(--move), width var(--move), opacity var(--move); } .column.back { transition-duration: var(--move-time), var(--move-time), .16s; } .away { opacity: 0; }
  .stack { position: absolute; inset-block: 0; left: 50%; translate: -50% 0; width: min(64px, max(3px, 100% - var(--gap))); }
  i { position: absolute; inset-inline: 0; background: var(--c); border-radius: min(var(--chart-mark-radius), 30cqw); transition: height var(--move), bottom var(--move); transition-delay: calc(min(var(--i), 12) * var(--step) * .4); }
</style>
