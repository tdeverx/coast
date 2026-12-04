<script lang="ts">
  import { loadingPulse } from '#lib/ui/visibility.js';
  import type { AnalyticsItem, AnalyticsReport } from './reports.js';
  import type { AnalyticsLink } from './navigation.js';
  import DetailCard from '#lib/ui/components/DetailCard.svelte';
  import MetricGrid from '#lib/ui/components/MetricGrid.svelte';
  import Icon from '#lib/ui/components/Icon.svelte';
  import { liquidGlass } from '#lib/ui/materials/glass.js';
  import ArtworkHighlight from './ArtworkHighlight.svelte';
  import ActivityChart from './ActivityChart.svelte';
  import RequestOutcomes from './RequestOutcomes.svelte';

  type Group = AnalyticsReport['groups'][number];
  let { data, link, overview = false, loading = false, error = '', retry }: {
    data?: AnalyticsReport; link: (target: AnalyticsLink) => string | undefined; overview?: boolean;
    loading?: boolean; error?: string; retry?: () => void;
  } = $props();

  const featured = $derived(data?.highlights ?? []);
  const groups = $derived(data?.groups ?? []);
  const trend = $derived(overview ? groups.find(group => group.chart?.length && group.display !== 'viewing-time') : undefined);
  const viewingTime = $derived(overview ? groups.find(group => group.display === 'viewing-time') : undefined);
  const trendInDeck = $derived(!!trend && featured.length > 0 && featured.length <= 2);
  const deckSize = $derived(featured.length + Number(trendInDeck));
  const outcomes = $derived(overview ? groups.find(group => group.display === 'request-outcomes' && group.items.some(item => item.fraction != null)) : undefined);
  const charts = $derived([trendInDeck ? undefined : trend, viewingTime].filter((group): group is Group => !!group));
  const remaining = $derived(groups.filter(group => group !== trend && group !== viewingTime && group !== outcomes));
  const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle:'medium', timeZone:'UTC' });

  function dateLabel(value: string) {
    const date = new Date(value);
    return Number.isFinite(date.valueOf()) ? dateFormat.format(date) : '';
  }
</script>

{#snippet row(item: AnalyticsItem)}
  {@const href = item.target && link(item.target)}
  <div class="report-row" class:linked={!!href}>
    {#if item.artwork}
      {#key item.artwork}<img class="thumb" class:square={item.artworkAspect === 'square'} src={item.artwork} alt=""
        loading="lazy" decoding="async" onerror={event => event.currentTarget.setAttribute('hidden','')}/>{/key}
    {/if}
    <div class="row-body">
      <div class="row-title">
        {#if href}<a {href}>{item.label}<Icon name="right" size={14}/></a>
        {:else}<strong>{item.label}</strong>{/if}
        {#if item.value}<span class="row-value">{item.value}</span>{/if}
      </div>
      {#if item.date || item.detail}<p class="row-detail">
        {#if item.date}<time datetime={item.date}>{dateLabel(item.date)}</time>{/if}
        {#if item.detail}<span>{item.detail}</span>{/if}
      </p>{/if}
      {#if item.fraction != null && Number.isFinite(item.fraction)}
        <progress value={Math.min(1, Math.max(0, item.fraction))} max="1" aria-label={item.label}></progress>
      {/if}
    </div>
  </div>
{/snippet}

{#snippet section(group: Group, wide = false)}
  <div class="group-tile" class:wide={wide || group.display === 'request-outcomes' || !!group.chart?.length || group.items.length > 6 || group.items.some(item => item.date)}>
    <DetailCard material="clear" title={group.title}>
      {#if group.display === 'request-outcomes'}
        <RequestOutcomes items={group.items} {link}/>
      {:else if group.chart?.length}
        <ActivityChart points={group.chart} title={group.title} duration={group.display === 'viewing-time'}/>
        <details class="exact-values"><summary>Exact values<Icon name="right" size={14}/></summary>
          <ul>{#each group.items as item}<li>{@render row(item)}</li>{/each}</ul>
        </details>
      {:else if group.items.length}
        <ul>{#each group.items as item}<li>{@render row(item)}</li>{/each}</ul>
      {:else}<p class="no-data">No records match this selection.</p>{/if}
    </DetailCard>
  </div>
{/snippet}

<div class="report-canvas">
{#if error}
  <div class="report-status" role="alert"><p>{error}</p>{#if retry}<button class="button control-subtle" onclick={retry}>Try again</button>{/if}</div>
{:else if loading && !data}
  <div class="skeleton-grid" use:loadingPulse role="status"><span class="sr-only">Loading activity</span>
    <div class="skeleton media-surface-edge"></div><div class="skeleton media-surface-edge"></div><div class="skeleton media-surface-edge"></div>
  </div>
{:else if data}
  <div class="bento" aria-busy={loading}>
    {#if featured.length}
      <div class="highlights" class:solo={deckSize === 1} class:trio={deckSize === 3} class:quartet={deckSize === 4}>
        {#each featured as item, i}<ArtworkHighlight {item} lead={i === 0} {link} reportTitle={data.title}/>{/each}
        {#if trendInDeck && trend}{@render section(trend)}{/if}
      </div>
    {/if}
    {#if outcomes}{@render section(outcomes, true)}{/if}
    {#if charts.length}
      <div class="charts">{#each charts as chart}{@render section(chart)}{/each}</div>
    {/if}
    {#if data.metrics.length}
      {#if data.metricsDisplay === 'request-outcomes'}
        <div class="group-tile wide"><DetailCard material="clear" title="After requests became playable"><RequestOutcomes items={data.metrics} {link}/></DetailCard></div>
      {:else}
        <section class="stat-strip glass" use:liquidGlass={{variant:'clear',renderer:'css'}} aria-label="At a glance">
          <MetricGrid items={data.metrics.map(item => ({ ...item, text: item.value.length > 14, href:item.target && link(item.target) }))}/>
        </section>
      {/if}
    {/if}
    {#each remaining as group}{@render section(group, remaining.length === 1)}{/each}
    {#if !groups.length && !data.metrics.length && !featured.length}
      <div class="group-tile wide"><DetailCard material="clear" title="No activity in this selection"><p class="no-data">Try another period or report.</p></DetailCard></div>
    {/if}
  </div>
  {#if data.coverage}<p class="coverage">{data.coverage}</p>{/if}
{/if}

</div>

<style>
  .report-canvas { container:bento / inline-size; min-width:0; --tile-gap:var(--auth-gap); }
  .bento, .skeleton-grid {
    --tile-pad:var(--gutter);
    display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:var(--tile-gap); align-items:start;
  }
  .bento :global(:is(.detail-card,.feature,.stat-strip).glass) { background-color:rgb(0 0 0 / 50%); }
  .wide, .highlights, .stat-strip, .charts { grid-column:1/-1; }
  .highlights { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:var(--tile-gap); }
  .highlights.solo { grid-template-columns:minmax(0,1fr); }
  .highlights.trio { grid-template-columns:minmax(0,1.06fr) minmax(0,1fr); }
  .trio > :global(.lead) { grid-row:span 2; }
  .highlights.quartet { grid-template-columns:repeat(3,minmax(0,1fr)); }
  .quartet > :global(.lead) { grid-column:1/-1; }
  .charts { display:grid; gap:var(--tile-gap); grid-template-columns:repeat(auto-fit,minmax(min(100%,21rem),1fr)); }
  .charts:has(details[open]) { align-items:start; }
  .highlights > .group-tile, .charts > .group-tile { grid-column:auto; }
  .stat-strip { min-width:0; padding:var(--tile-pad); border-radius:var(--glass-surface-radius); }
  .report-row:has(a:focus-visible) { outline:2px solid var(--accent); outline-offset:-2px; }
  .report-row a::after { content:''; position:absolute; inset:0; border-radius:inherit; }
  .row-value { color:var(--menu-row-ink); font-size:var(--text-md); font-weight:var(--weight-medium); line-height:var(--leading-normal); }
  .report-row :global(img[hidden]) { display:none; }
  .group-tile { min-width:0; }
  .group-tile :global(.detail-card) { height:100%; min-height:0; gap:var(--tile-gap); padding:var(--tile-pad); border-radius:var(--glass-surface-radius); }
  .group-tile :global(.detail-card > header h3) { font-size:var(--text-xl); line-height:var(--leading-tight); font-weight:var(--weight-strong); letter-spacing:var(--tracking-tight); }
  .stat-strip :global(.metrics) { grid-template-columns:repeat(auto-fit,minmax(min(100%,152px),1fr)); gap:var(--tile-pad) var(--tile-gap); }
  .stat-strip :global(.metrics > div) { gap:var(--row-text-gap); }
  .stat-strip :global(.metrics p) { color:var(--muted); }
  .stat-strip :global(.metrics dt) { font-weight:var(--weight-semibold); color:var(--menu-row-ink); }
  ul { list-style:none; margin:0; padding:0; }
  li + li { border-top:1px solid color-mix(in srgb,var(--line) 65%,transparent); }
  .report-row { position:relative; display:flex; gap:var(--auth-gap); align-items:center; min-height:var(--control-hero-height); padding-block:var(--auth-action-gap); border-radius:var(--segment-inset); }
  .row-body { flex:1; min-width:0; }
  .row-title { display:flex; align-items:baseline; justify-content:space-between; gap:var(--auth-gap); overflow-wrap:anywhere; }
  .row-title a,.row-title strong { color:var(--ink); font-size:var(--text-md); font-weight:var(--weight-semibold); line-height:var(--leading-normal); }
  .row-title :global(svg) { display:inline; vertical-align:-2px; }
  .row-value { text-align:end; max-width:52%; font-variant-numeric:tabular-nums; }
  .row-detail { display:flex; column-gap:var(--auth-action-gap); flex-wrap:wrap; margin:var(--row-text-gap) 0 0; color:var(--muted); font-size:var(--text-sm); line-height:var(--leading-normal); }
  .thumb { flex:none; width:40px; height:52px; object-fit:cover; border-radius:var(--chart-mark-radius); }
  .thumb.square { height:40px; }
  .exact-values { margin-block:var(--tile-gap) calc(-1 * var(--auth-action-gap)); border-block-start:1px solid var(--chart-grid); }
  summary { display:flex; align-items:center; justify-content:space-between; gap:var(--auth-action-gap); min-height:var(--control-height); cursor:pointer; color:var(--menu-row-ink); font-weight:var(--weight-semibold); list-style:none; }
  summary::-webkit-details-marker { display:none; }
  summary:focus-visible { outline-offset:2px; border-radius:var(--chart-mark-radius); }
  .exact-values[open] { margin-block-end:0; }
  .exact-values[open] summary :global(svg) { transform:rotate(90deg); }
  progress { width:100%; height:5px; accent-color:var(--accent); }
  .coverage,.no-data { color:var(--muted); font-size:var(--text-md); }
  .coverage { margin-block:var(--auth-gap); }
  .no-data { margin:0; }
  .report-status { display:grid; justify-items:start; gap:var(--auth-gap); }
  .skeleton-grid > div { min-height:100px; border-radius:var(--glass-surface-radius); }
  .skeleton-grid > div:first-of-type { grid-row:span 2; }
  @media (hover:hover) {
    .report-row.linked:hover { background:var(--control-hover-fill); }
    summary:hover { color:var(--ink); }
  }
  @container bento (min-width:780px) {
    .bento, .skeleton-grid { --tile-gap:16px; }
  }
  @container bento (max-width:780px) {
    .highlights.quartet { grid-template-columns:repeat(2,minmax(0,1fr)); }
    .quartet > :global(.lead) { grid-column:auto; }
  }
  @container bento (max-width:580px) {
    .bento { --tile-pad:16px; }
    .bento, .highlights, .highlights.trio, .highlights.quartet { grid-template-columns:minmax(0,1fr); }
    .trio > :global(.lead) { grid-row:auto; }
    .group-tile,.stat-strip { grid-column:1/-1; }
    .stat-strip :global(.metrics) { grid-template-columns:repeat(2,minmax(0,1fr)); }
    .skeleton-grid { grid-template-columns:1fr; }
    .skeleton-grid > div:first-of-type { min-height:180px; grid-row:auto; }
  }
</style>
