<script lang="ts">
  import Icon from '#lib/ui/components/Icon.svelte';
  import { blackFadeGradient } from '#lib/ui/materials/black-fade.js';
  import { liquidGlass } from '#lib/ui/materials/glass.js';
  import type { AnalyticsLink } from './navigation.js';
  import type { AnalyticsItem } from './reports.js';

  let { item, lead, link, reportTitle }: {
    item: AnalyticsItem;
    lead: boolean;
    link: (target: AnalyticsLink) => string | undefined;
    reportTitle?: string;
  } = $props();

  const scrim = blackFadeGradient('bottom', 'var(--canvas)', .96);
  let artwork = $derived(item.artwork);
  const inset = $derived(!!artwork && (item.artworkAspect === 'square' || item.artworkAspect === 'portrait'));
  const fullBleed = $derived(!!artwork && !inset);
  const href = $derived(item.target && link(item.target));

  function imageFailed(event: Event) {
    const image = event.currentTarget;
    if (image instanceof HTMLImageElement && image.getAttribute('src') === artwork) artwork = undefined;
  }
</script>

<article class="feature" class:lead class:picture={!!artwork} class:inset class:media-surface-edge={fullBleed}
  class:glass={!fullBleed} class:interactive={!!href} style:--art-scrim={scrim}
  use:liquidGlass={{ enabled: !fullBleed, variant: 'clear', renderer: 'css' }}>
  {#if fullBleed}
    <img class="backdrop" src={artwork} alt="" loading={lead ? 'eager' : 'lazy'} decoding="async" onerror={imageFailed}/>
  {/if}
  <div class="feature-content">
    {#if inset}
      <img class="cover" class:portrait={item.artworkAspect === 'portrait'} src={artwork} alt=""
        loading={lead ? 'eager' : 'lazy'} decoding="async" onerror={imageFailed}/>
    {/if}
    <div class="copy">
      {#if item.detail && item.detail !== reportTitle}<span class="eyebrow">{item.detail}</span>{/if}
      <h3>
        {#if href}<a {href} aria-label={'View ' + item.label}>{item.label}<Icon name="right" size={16}/></a>
        {:else}{item.label}{/if}
      </h3>
      {#if item.value}<p>{item.value}</p>{/if}
    </div>
  </div>
</article>

<style>
  .feature {
    position: relative;
    isolation: isolate;
    display: grid;
    container-type: inline-size;
    min-inline-size: 0;
    overflow: hidden;
    border-radius: var(--glass-surface-radius);
  }
  .media-surface-edge { background: var(--canvas); }
  .backdrop {
    position: absolute;
    inset: 0;
    z-index: -1;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .media-surface-edge::before { position: absolute; content: ''; inset: 0; background: var(--art-scrim); }
  .media-surface-edge::after {
    z-index: 2;
    border: 0;
    box-shadow: inset 0 0 0 var(--media-surface-edge-width) var(--white);
    transition: box-shadow var(--fast) var(--ease), opacity var(--fast) var(--ease);
  }
  .feature-content {
    min-inline-size: 0;
    display: grid;
    align-content: center;
    padding: var(--tile-pad, var(--gutter));
    border-radius: inherit;
  }
  .media-surface-edge .feature-content {
    z-index: 1;
    align-content: end;
    min-block-size: clamp(142px, 44cqi, 210px);
  }
  .lead.media-surface-edge .feature-content { min-block-size: clamp(204px, 52cqi, 335px); }
  .inset .feature-content {
    grid-template-columns: min(38%, 190px) minmax(0, 1fr);
    align-items: center;
    gap: var(--tile-pad, var(--auth-gap));
  }
  .cover {
    width: 100%;
    aspect-ratio: 1;
    object-fit: cover;
    border-radius: calc(var(--glass-surface-radius) - var(--segment-inset));
  }
  .cover.portrait { aspect-ratio: 2/3; object-fit: contain; }
  .copy { min-inline-size: 0; overflow-wrap: anywhere; }
  .eyebrow, .copy p {
    color: var(--menu-row-ink);
    font-size: var(--text-md);
    font-weight: var(--weight-medium);
    line-height: var(--leading-normal);
  }
  h3 {
    margin: var(--row-text-gap) 0;
    color: var(--ink);
    font-size: var(--text-2xl);
    font-weight: var(--weight-bold);
    line-height: var(--leading-tight);
    letter-spacing: var(--tracking-tight);
  }
  .lead h3 { font-size: var(--text-hero-mobile); }
  .copy p { margin: 0; }
  a { color: inherit; }
  a :global(svg) { display: inline; margin-inline-start: 2px; vertical-align: .04em; }
  a::after { content: ''; position: absolute; inset: 0; z-index: 1; border-radius: var(--glass-surface-radius); }
  a:focus-visible { outline: none; }
  .feature:has(a:focus-visible) { outline: 2px solid var(--accent); outline-offset: -2px; }
  .media-surface-edge:has(a:focus-visible)::after { box-shadow: inset 0 0 0 var(--media-card-hover-edge-width) var(--white); opacity: 1; }
  @media (hover: hover) {
    .media-surface-edge.interactive:hover::after { box-shadow: inset 0 0 0 var(--media-card-hover-edge-width) var(--white); opacity: 1; }
    .glass a:hover::after { background: var(--control-hover-fill); }
  }
  @media (prefers-reduced-motion: reduce) { .media-surface-edge::after { transition: none; } }
  @container (max-width: 365px) {
    h3 { font-size: var(--text-xl); }
    .lead h3 { font-size: var(--text-2xl); }
    .inset .feature-content { grid-template-columns: min(31%, 100px) minmax(0, 1fr); gap: var(--auth-gap); }
  }
  @container (max-width: 240px) {
    .inset .feature-content { grid-template-columns: 1fr; }
    .cover { max-inline-size: 100px; }
  }
</style>
