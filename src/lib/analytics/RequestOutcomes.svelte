<script lang="ts">
  import type { AnalyticsItem } from './reports.js';
  import type { AnalyticsLink } from './navigation.js';
  import Icon from '#lib/ui/components/Icon.svelte';

  let { items, link }: {
    items: AnalyticsItem[];
    link: (target: AnalyticsLink) => string | undefined;
  } = $props();

  const hasWindow = $derived(items.some(item => (item.fraction ?? 0) > 0));

  function share(fraction: number) {
    const percent = Math.round(fraction * 100);
    if (fraction > 0 && percent === 0) return '<1%';
    if (fraction < 1 && percent === 100) return '>99%';
    return percent + '%';
  }
</script>

{#snippet outcome(item: AnalyticsItem, linked: boolean)}
  <span class="swatch" aria-hidden="true"></span>
  <strong class="count">{item.value}</strong>
  <span class="label">{item.label}</span>
  {#if hasWindow && item.fraction != null}<span class="sr-only">({share(item.fraction)})</span>{/if}
  {#if linked}<Icon name="right" size={14}/>{/if}
{/snippet}

{#if items.length}
  <div class="outcomes">
    {#if hasWindow}
      <div class="bar" aria-hidden="true">
        {#each items as item}
          <span class="band" style:flex-grow={item.fraction ?? 0}>
            {#if item.fraction}<span class="share">{share(item.fraction)}</span>{/if}
          </span>
        {/each}
      </div>
    {:else}
      <p>No requests reached the end of the follow-up window in this period.</p>
    {/if}
    <ul aria-label="Request outcomes">
      {#each items as item}
        {@const href = item.target && link(item.target)}
        <li>
          {#if href}
            <a class="key" {href}>{@render outcome(item, true)}</a>
          {:else}
            <span class="key">{@render outcome(item, false)}</span>
          {/if}
        </li>
      {/each}
    </ul>
  </div>
{:else}
  <p>No request outcomes are available for this selection.</p>
{/if}

<style>
  .outcomes {
    container-type: inline-size;
    display: grid;
    gap: var(--segment-inset);
  }
  .bar {
    display: flex;
    overflow: hidden;
    block-size: clamp(24px, 3cqi, 32px);
    border-radius: var(--chart-mark-radius);
    background: var(--chart-track);
  }
  .band, li { --outcome-color: var(--chart-series-1); }
  .band:nth-child(2), li:nth-child(2) { --outcome-color: color-mix(in srgb, var(--chart-series-1) 66%, var(--surface)); }
  .band:nth-child(3), li:nth-child(3) {
    --outcome-color: color-mix(in srgb, var(--muted) 38%, var(--surface));
    --share-ink: var(--chart-label);
  }
  .band {
    container: outcome-band / inline-size;
    display: grid;
    place-items: center;
    min-inline-size: 0;
    flex-basis: 0;
    background: var(--outcome-color);
  }
  .share {
    display: none;
    color: var(--share-ink, var(--chart-on-fill));
    font-size: var(--text-sm);
    font-weight: var(--weight-semibold);
    font-variant-numeric: tabular-nums;
    line-height: var(--leading-solid);
  }
  @container outcome-band (min-width: 5ch) {
    .share { display: block; }
  }
  ul {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--auth-gap);
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li { min-inline-size: 0; }
  .key {
    display: flex;
    align-items: center;
    gap: var(--segment-inset);
    min-block-size: var(--control-hero-height);
    padding-inline: var(--segment-inset);
    border-radius: var(--chart-mark-radius);
    color: var(--ink);
    font-size: var(--text-md);
    line-height: var(--leading-normal);
  }
  .swatch {
    flex: none;
    inline-size: 10px;
    block-size: 10px;
    margin-inline-end: var(--segment-inset);
    border-radius: var(--chart-swatch-radius);
    background: var(--outcome-color);
  }
  .count {
    color: var(--chart-label);
    font-size: var(--text-xl);
    font-weight: var(--weight-semibold);
    font-variant-numeric: tabular-nums;
    line-height: var(--leading-tight);
    letter-spacing: var(--tracking-tight);
  }
  .label { font-weight: var(--weight-medium); overflow-wrap: anywhere; }
  .key :global(svg) { flex: none; color: var(--muted); }
  a.key:focus-visible { outline-offset: -2px; }
  @media (hover: hover) {
    a.key:hover { background: var(--control-hover-fill); }
  }
  p { margin: 0; color: var(--muted); font-size: var(--text-md); }
  @container (max-width: 36rem) {
    ul { grid-template-columns: 1fr; gap: 0; }
    .label { order: 1; flex: 1; }
    .count, .key :global(svg) { order: 2; }
  }
</style>
