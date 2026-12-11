<script lang="ts">
  import type { InsightContent } from '#lib/ui/insights/types.js';
  import ChartView from '../charts/ChartView.svelte';
  import FactList from './FactList.svelte';
  import MetricGrid from './MetricGrid.svelte';
  import type { Snippet } from 'svelte';
  import CardExpansion from './CardExpansion.svelte';
  import {captureCardOrigin,type CardOrigin} from '../card-expansion';
  import Icon from './Icon.svelte';
  import Button from './Button.svelte';
  import {contextGesture} from '../context-gesture';
  import { liquidGlass } from '#lib/ui/materials/glass.js';
  let { title, description, children, footer, content, footerText, footerLink, material,menu,leading,leadingLayout='stack',leadingSize,obscured=false }: {
    content?: InsightContent;
    material?: 'clear';
    footerText?: string;
    footerLink?: {href:string;label:string;external?:boolean};
    title: string;
    description?: string;
    children?: Snippet;
    footer?: Snippet;
    menu?:Snippet;
    leading?:Snippet;
    leadingLayout?:'stack'|'inline';
    leadingSize?:number;
    obscured?:boolean;
  } = $props();
  let expanded=$state(false),expansionReady=$state(false);
  let card=$state<HTMLElement>();
  let origin=$state<CardOrigin>();
  let menuButton=$state<Button>();
  function cardMenu(node:HTMLElement){const gesture=contextGesture(node,point=>menuButton?.openAt(point));return()=>gesture.destroy();}
  function toggle(){if(!expanded){origin=captureCardOrigin(card);expansionReady=true;}expanded=!expanded;}
  function openCard(event:MouseEvent){if(event.target instanceof Element&&event.target.closest('a,button,input,select,summary,details'))return;toggle();}
</script>

<div bind:this={card} class="detail-card glass" class:inline-leading={leadingLayout==='inline'&&!!leading} class:sized-leading={leadingSize!==undefined} class:obscured={obscured&&!expanded} style:--detail-card-leading-size={leadingSize?`${leadingSize}px`:undefined} role="button" tabindex="0" onclick={openCard} onkeydown={event=>{if(event.target===event.currentTarget&&(event.key==='Enter'||event.key===' ')){event.preventDefault();toggle();}}} aria-haspopup="dialog" use:liquidGlass={{variant:material==='clear'?'clear':'glassDark',renderer:'css',optics:false}} {@attach menu?cardMenu:undefined} aria-label={title}>
  {#if leading}<div class="leading">{@render leading()}</div>{/if}
  <header>
    <h3>{title}</h3>
    {#if description}<p class="description">{description}</p>{/if}
  </header>
  {#if children || content}<div class="body" data-expansion-copy>{@render cardBody()}</div>{/if}
  {#if footer || footerText || footerLink}<footer>
    {#if footer}{@render footer()}{:else}{footerText ?? ''}{#if footerLink}<a href={footerLink.href}
      target={footerLink.external ? '_blank' : undefined} rel={footerLink.external ? 'noreferrer' : undefined}>{footerLink.label}</a>{/if}{/if}
  </footer>{/if}
{#if menu}<div class="detail-menu"><Button menu material="clear" bind:this={menuButton} label={`Actions for ${title}`} iconSize={18} triggerClass="icon-button card-menu-pill">{@render menu()}</Button></div>{:else}<span class="detail-expand" aria-hidden="true"><Icon name="right" size={12}/></span>{/if}
</div>

{#snippet cardBody()}
    {#if content?.kind === 'chart'}<ChartView model={content.model} compact />
    {:else if content?.kind === 'facts'}<FactList {...content.props} />
    {:else if content?.kind === 'metrics'}<MetricGrid {...content.props} />
    {:else if content?.kind === 'text'}<p class:muted={content.muted}>{content.text}</p>
    {:else}{@render children?.()}{/if}
{/snippet}
{#if expansionReady}<CardExpansion {card} {origin} bind:open={expanded} label={title}/>{/if}
<style>
  .detail-card {
    --detail-card-radius:var(--media-card-corner-radius);
    --detail-card-padding:20px;
    position: relative;
    isolation: isolate;
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-width: 0;
    min-height: 200px;
    cursor: pointer;
    transition:transform var(--card-hover-duration,320ms) ease-out;
    margin: 0;
    padding:var(--detail-card-padding);
    border-radius:var(--detail-card-radius);
    color: var(--ink);
    scroll-snap-align: start;
    overflow-wrap: anywhere;
  }
  h3 {
    margin: 0;
    font-size: var(--text-md);
    font-weight: var(--weight-semibold);
    line-height: var(--leading-normal);
  }
  .description,
  footer {
    color: rgb(255 255 255 / .8);
    font-size: var(--text-sm);
    line-height: var(--leading-relaxed);
  }
  .description {
    margin-block-start: var(--row-text-gap);
  }
  .body {
    min-width: 0;
    font-weight: var(--weight-medium);
    color: rgb(255 255 255 / .8);
    font-size: var(--text-md);
    line-height: var(--leading-relaxed);
  }
  footer {
    margin-top: auto;
  }
  header,footer,.leading{flex-shrink:0;}
  .detail-card:has(.leading){--detail-card-art-inset:8px;gap:8px;}
  .leading{margin-block-start:calc(var(--detail-card-art-inset,8px) - var(--detail-card-padding));margin-inline-start:calc(var(--detail-card-art-inset,8px) - var(--detail-card-padding));margin-block-end:8px;}
  .detail-card:has(.leading) .body> :global(p){-webkit-line-clamp:3;line-clamp:3;}
  .body :global(.metrics dd) { color:var(--ink);font-size:var(--text-2xl);font-weight:var(--weight-semibold); }
  .body :global(.metrics dt) { color:rgb(255 255 255 / .8);font-weight:var(--weight-semibold); }
  .body :global(dl:not(.metrics) dt) { color:rgb(255 255 255 / .65);font-weight:var(--weight-medium); }
  .body :global(dl:not(.metrics) dd) { color:rgb(255 255 255 / .9); }
  .detail-card:not(:global(.promoted-card)):is(:hover,:focus-within){transform:scale(var(--media-card-hover-scale,1.03));}
  .detail-expand{position:absolute;inset-inline-end:20px;inset-block-start:22px;opacity:.6;}
  .detail-menu{position:absolute;inset-inline-end:var(--detail-card-art-inset,8px);inset-block-start:var(--detail-card-art-inset,8px);}
  .detail-menu :global(.card-menu-pill){width:37px;min-width:37px;height:28px;min-height:28px;border-radius:14px;padding:7px 10px;opacity:0;pointer-events:none;transition:opacity var(--fast) var(--ease);}
  .detail-card:is(:hover,:focus-within) .detail-menu :global(.card-menu-pill),.detail-menu :global(.card-menu-pill[aria-expanded='true']){opacity:1;pointer-events:auto;}
  @media(prefers-reduced-motion:no-preference){.detail-menu :global(.card-menu-pill){transform-origin:center;transition:opacity var(--fast) var(--ease),scale var(--card-hover-duration,320ms) var(--card-elastic-easing,var(--ease));}.detail-menu :global(.card-menu-pill:is(:hover,:focus-visible)){scale:var(--card-control-hover-scale,1.08);}}
  @media(width < 640px){.detail-menu :global(.card-menu-pill){opacity:1;pointer-events:auto;}}
  .detail-card:has(.detail-menu) header{padding-inline-end:44px;}
  .detail-card:has(.leading) header{padding-inline-end:0;}
  .detail-card.inline-leading{display:grid;min-height:0;grid-template-columns:max-content minmax(0,1fr);grid-template-rows:min-content minmax(0,1fr);column-gap:16px;align-content:start;align-items:start;}
  .detail-card.inline-leading:has(footer){grid-template-rows:auto auto auto;}
  .inline-leading .leading{grid-column:1;grid-row:1 / -1;margin-block-end:calc(var(--detail-card-art-inset,8px) - var(--detail-card-padding));}
  .inline-leading header{grid-column:2;grid-row:1;}
  .inline-leading .body{grid-column:2;grid-row:2;}
  .inline-leading footer{grid-column:2;grid-row:3;margin-top:0;}
  .detail-card.inline-leading:global(.card-moving){grid-template-rows:auto minmax(0,1fr);}
  .detail-card.inline-leading:global(.card-moving):has(footer){grid-template-rows:auto minmax(0,1fr) auto;}
  .detail-card.inline-leading.sized-leading:not(:global(.promoted-card)){height:calc(var(--detail-card-leading-size) + 2 * var(--detail-card-art-inset,8px));}
  .inline-leading.sized-leading:not(:global(.promoted-card)) h3{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
  .inline-leading.sized-leading:not(:global(.promoted-card)) .body> :global(p){-webkit-line-clamp:2;line-clamp:2;}
  .inline-leading:global(.card-moving) .body{align-self:stretch;}
  .obscured :is(.leading,header,.body){filter:blur(4px);}
  @media(prefers-reduced-motion:no-preference){.leading,header,.body{transition:filter var(--card-hover-duration,320ms) ease-out;}}
  .detail-card.inline-leading:has(.detail-menu) header{padding-inline-end:36px;}
  header{padding-inline-end:20px;}
  .body> :global(p){display:-webkit-box;-webkit-line-clamp:5;line-clamp:5;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-line;}
  .body :global(dl:not(.metrics)>div:nth-child(n+5)){display:none;}
  .detail-card:global(.promoted-card){max-height:calc(100dvh - 64px);overflow-y:auto;overscroll-behavior:contain;width:100%;transform:none;min-height:var(--expanded-card-min-height,200px);scroll-snap-align:none;cursor:default;}:global(.promoted-card) .body> :global(p){display:block;overflow:visible;}:global(.promoted-card) .body :global(dl:not(.metrics)>div:nth-child(n+5)){display:grid;}:global(.promoted-card) .detail-expand{display:none;}
  .detail-card:global(.card-moving){overflow:hidden;}
  .detail-card:global(.card-moving) .body{flex:1;min-block-size:0;overflow:hidden;}
  .detail-card:global(.card-moving) .body> :global(p){display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:var(--card-visible-lines,unset);line-clamp:var(--card-visible-lines,unset);overflow:hidden;}
  @media(prefers-reduced-motion:reduce){.detail-card{transition:none;}.detail-card:not(:global(.promoted-card)):is(:hover,:focus-within){transform:none;}}
  @media (max-width: 600px) {
    .detail-card {
      --detail-card-padding:18px;
      gap: 14px;
    }
  }
</style>
