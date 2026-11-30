<script lang="ts">
  import type { AnalyticsChartPoint } from './reports.js';

  let { points, title, duration = false }: { points: AnalyticsChartPoint[]; title: string; duration?: boolean } = $props();
  const id = $props.id();
  let selection = $state<number>();
  let hovered = $state<number>();

  const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const fullDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const compactNumber = new Intl.NumberFormat('en-GB', { notation: 'compact' });
  const weekMs = 7 * 86_400_000;
  const bars = $derived.by(() => {
    let slot = 0;
    let previous = NaN;
    return points.map((point, i) => {
      const stamp = /^\d{4}-\d{2}-\d{2}$/.test(point.label) ? Date.parse(point.label + 'T00:00:00Z') : NaN;
      const weekly = Number.isFinite(stamp);
      const bucket = weekly ? Math.floor(stamp / weekMs) : /^\d{2}:00$/.test(point.label) ? Number(point.label.slice(0, 2)) : NaN;
      const distance = Number.isFinite(bucket - previous) ? bucket - previous : 1;
      // Preserve an empty bucket. Longer gaps get an explicit axis break instead of inventing observations.
      if (i) slot += Math.min(2, Math.max(1, distance));
      previous = bucket;
      const missing = Math.max(0, distance - 1);
      const interval = weekly ? 'week' : 'hour';
      return {
        slot, missing, value: point.value, count: point.displayValue ?? point.value.toLocaleString(),
        label: (weekly ? 'Week of ' + fullDate.format(stamp) : point.label) + (Number.isFinite(bucket) ? ' UTC' : ''),
        timed: Number.isFinite(bucket),
        tick: weekly ? shortDate.format(stamp) : point.label,
        gapLabel: missing ? missing + ' ' + interval + (missing === 1 ? '' : 's') + ' without records' : ''
      };
    });
  });
  const slots = $derived((bars.at(-1)?.slot ?? 0) + 1);
  const peak = $derived(Math.max(1, ...bars.map(point => point.value)));

  function niceStep(minimum: number) {
    const power = 10 ** Math.floor(Math.log10(minimum));
    return (minimum <= power ? 1 : minimum <= 2 * power ? 2 : minimum <= 5 * power ? 5 : 10) * power;
  }
  const step = $derived.by(() => {
    const minimum = Math.max(1, peak / 3);
    if (!duration) return niceStep(minimum);
    return [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800].find(seconds => seconds >= minimum)
      ?? 3600 * niceStep(Math.max(1, minimum / 3600));
  });
  const ceiling = $derived(Math.ceil(peak / step) * step);

  function scaleLabel(value: number) {
    if (!duration) return compactNumber.format(value);
    if (value === 0) return '0';
    if (value % 3600 === 0) return compactNumber.format(value / 3600) + 'h';
    if (value % 60 === 0) return compactNumber.format(value / 60) + 'm';
    return value + 's';
  }
  const guides = $derived(Array.from({ length: ceiling / step + 1 }, (_, i) => ({
    label: scaleLabel(i * step), y: 100 * (1 - i * step / ceiling)
  })));
  const selected = $derived(Math.min(selection ?? bars.length - 1, bars.length - 1));
  const inspected = $derived(hovered !== undefined && bars[hovered] ? hovered : selected);
  const ticks = $derived.by(() => {
    if (!bars.length) return [];
    const last = bars.length - 1;
    const ticks = [0];
    for (let i = 1; i < last; i++) {
      if (bars[i].slot - bars[ticks[ticks.length - 1]].slot >= slots / 5 && bars[last].slot - bars[i].slot >= slots / 5) ticks.push(i);
    }
    if (last) ticks.push(last);
    return ticks;
  });
  const lines = $derived.by(() => {
    if (!duration) return [];
    const runs: { first: number; last: number; path: string }[] = [];
    for (const bar of bars) {
      const x = (bar.slot + 0.5) / slots * 100;
      const y = 100 * (1 - bar.value / ceiling);
      const previous = runs.at(-1);
      if (!previous || bar.missing) runs.push({ first: x, last: x, path: 'M' + x + ',' + y });
      else {
        previous.path += ' L' + x + ',' + y;
        previous.last = x;
      }
    }
    return runs.filter(run => run.first !== run.last);
  });

  function navigate(event: KeyboardEvent, index: number) {
    let next: number;
    switch (event.key) {
      case 'ArrowLeft': next = Math.max(0, index - 1); break;
      case 'ArrowRight': next = Math.min(bars.length - 1, index + 1); break;
      case 'Home': next = 0; break;
      case 'End': next = bars.length - 1; break;
      default: return;
    }
    event.preventDefault();
    const button = event.currentTarget as HTMLButtonElement;
    const destination = button.parentElement?.children.item(next);
    if (destination instanceof HTMLButtonElement) destination.focus({ preventScroll: true });
  }
</script>

{#if bars.length}
  <div class="activity-bars" style:--columns={slots}>
    <p class="readout"><strong>{bars[inspected].count}</strong><span>{bars[inspected].label}</span></p>
    <div class="chart">
      <div class="scale" aria-hidden="true">
        {#each guides as guide}<span style:top={guide.y + '%'}>{guide.label}</span>{/each}
      </div>
      <div class="field">
        <div class="guides" aria-hidden="true">
          {#each guides as guide}<i class:baseline={guide.y === 100} style:top={guide.y + '%'}></i>{/each}
          {#each bars as bar}
            {#if bar.missing > 1}<span class="axis-break" style:left={100 * (bar.slot - 0.5) / slots + '%'}>//</span>{/if}
          {/each}
        </div>
        {#if duration}
          <svg class="trace" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
            <defs><linearGradient id={id + '-area'} x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox">
              <stop stop-color="currentColor" stop-opacity=".24"/><stop offset="1" stop-color="currentColor" stop-opacity=".025"/>
            </linearGradient></defs>
            {#each lines as run}
              <path d={run.path + ' L' + run.last + ',100 L' + run.first + ',100 Z'} fill={'url(#' + id + '-area)'}/>
              <path d={run.path} fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
            {/each}
          </svg>
        {/if}
        <div class="plot" role="toolbar" tabindex="-1" aria-label={bars[0].timed ? title + ' (UTC)' : title} aria-orientation="horizontal" onpointerleave={() => hovered = undefined}>
          {#each bars as bar, i}
            <button type="button" class:inspected={inspected === i} tabindex={selected === i ? 0 : -1}
              style:grid-column={bar.slot + 1} style:--height={100 * bar.value / ceiling + '%'}
              aria-label={bar.label + ', ' + bar.count + (bar.missing ? ', after ' + bar.gapLabel : '')} aria-pressed={selected === i}
              onpointerenter={event => { if (event.pointerType !== 'touch') hovered = i; }}
              onfocus={() => { selection = i; hovered = undefined; }}
              onclick={() => { selection = i; hovered = undefined; }}
              onkeydown={event => navigate(event, i)}>
              <span class={duration ? 'dot' : 'column'}></span>
            </button>
          {/each}
        </div>
      </div>
      <div class="axis" aria-hidden="true">
        {#each ticks as i}
          <span style:grid-column={bars[i].slot + 1} class:inner={i !== 0 && i !== bars.length - 1}
            class:first={i === 0 && slots > 5} class:last={i === bars.length - 1 && slots > 5}>{bars[i].tick}</span>
        {/each}
      </div>
    </div>
  </div>
{:else}
  <p class="empty">No activity in this period.</p>
{/if}

<style>
  .activity-bars {
    container: activity-chart / inline-size;
    min-inline-size: 0;
    font-variant-numeric: tabular-nums;
  }
  .readout {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: var(--row-text-gap) var(--auth-action-gap);
    margin: 0 0 var(--auth-gap);
    color: var(--chart-muted);
    font-size: var(--text-sm);
    line-height: var(--leading-normal);
  }
  .readout strong { color: var(--chart-label); font-size: var(--text-xl); font-weight: var(--weight-semibold); line-height: var(--leading-tight); }
  .chart { display: grid; grid-template-columns: max-content minmax(0,1fr); gap: var(--auth-action-gap); }
  .scale, .field { position: relative; block-size: clamp(90px, 24cqi, 144px); }
  .scale { display: grid; font-size: var(--text-sm); color: var(--chart-muted); }
  .scale span { position: relative; grid-area: 1 / 1; justify-self: end; align-self: start; transform: translateY(-50%); }
  .guides, .trace, .plot { position: absolute; inset: 0; }
  .guides, .trace { pointer-events: none; }
  .guides i { position: absolute; inset-inline: 0; border-block-start: 1px dashed var(--chart-grid); }
  .guides .baseline { border-block-start: 1px solid var(--chart-axis); }
  .trace { width: 100%; height: 100%; color: var(--chart-series-1); overflow: visible; }
  .plot, .axis { display: grid; grid-template-columns: repeat(var(--columns), minmax(0,1fr)); }
  button {
    position: relative;
    display: flex;
    align-items: end;
    justify-content: center;
    min-inline-size: 0;
    min-block-size: 0;
    padding: 0;
    border: 0;
    border-radius: var(--chart-cell-radius);
    background: transparent;
    cursor: pointer;
  }
  button:focus-visible { outline-offset: -2px; }
  .column {
    display: block;
    inline-size: min(67%, 72px);
    block-size: var(--height);
    border-radius: var(--chart-cell-radius) var(--chart-cell-radius) 0 0;
    background: color-mix(in srgb, var(--chart-series-1) 78%, var(--surface));
  }
  .inspected .column { background: var(--chart-series-1); }
  .dot {
    position: absolute;
    bottom: var(--height);
    left: 50%;
    width: 7px;
    height: 7px;
    transform: translate(-50%, 50%);
    border-radius: 50%;
    background: var(--chart-series-1);
  }
  .inspected .dot { outline: 2px solid var(--chart-highlight); outline-offset: 2px; }
  .axis { grid-column: 2; color: var(--chart-muted); font-size: var(--text-sm); line-height: var(--leading-normal); }
  .axis span { grid-row: 1; justify-self: center; white-space: nowrap; }
  .axis .first { justify-self: start; }
  .axis .last { justify-self: end; }
  .axis-break {
    position: absolute;
    top: 100%;
    transform: translate(-50%, -50%);
    color: var(--chart-muted);
    font-size: var(--text-sm);
    font-weight: var(--weight-semibold);
    line-height: var(--leading-solid);
  }
  .empty { margin: 0; color: var(--chart-muted); }
  @container activity-chart (max-width: 19rem) {
    .axis .inner { display: none; }
  }
</style>
