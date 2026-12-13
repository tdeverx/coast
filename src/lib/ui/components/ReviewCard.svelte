<script lang="ts">
  import {liquidGlass} from '#lib/ui/materials/glass.js';
  import type {Review} from '#lib/media/details.js';
  import TextLink from './TextLink.svelte';
  import Icon from './Icon.svelte';
  import CardExpansion from './CardExpansion.svelte';
  import {captureCardOrigin,type CardOrigin} from '../card-expansion';
  let {review}:{review:Review&{source:string}}=$props();
  let expanded=$state(false),expansionReady=$state(false);
  let card=$state<HTMLElement>();
  let origin=$state<CardOrigin>();
  function toggle(){if(!expanded){origin=captureCardOrigin(card);expansionReady=true;}expanded=!expanded;}
  let revealed=$state(false);
  const concealed=$derived(review.spoiler&&!revealed);
  const date=$derived(review.date?new Date(review.date):null);
  const dateText=$derived(date&&!Number.isNaN(date.getTime())?new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric'}).format(date):'');
</script>
<article bind:this={card} class="review-card glass" use:liquidGlass={{variant:'glassDark',renderer:'css',optics:false}} aria-label={`Review by ${review.author}`}>
  <button class="open-review" aria-label={expanded?'Compress review':review.spoiler?'Open spoiler review':'Open full review'} aria-expanded={expanded} aria-haspopup="dialog" onclick={toggle}></button>
  <div class="review-context">
    {#if review.rating!==undefined}<span class="review-score"><Icon name="star" size={16}/>{review.rating}<span class="score-scale">/ 10</span></span>
    {:else if review.recommendation!==undefined}<span class="recommendation" class:negative={!review.recommendation}><Icon name={review.recommendation?'checkCircle':'closeCircle'} size={16}/>{review.recommendation?'Recommended':'Not recommended'}</span>{/if}
    {#if dateText}<time class="review-date" datetime={review.date}>{dateText}</time>{/if}
  </div>
  <div class="review-copy" data-expansion-copy>
    {#if concealed}<p class="spoiler-copy">This review contains spoilers.</p>{#if expanded}<button class="reveal-review" onclick={()=>revealed=true}>Reveal review</button>{/if}
    {:else}<p>{review.text}</p>{/if}
  </div>
  <footer>
    {#if review.author!=='Steam user'}<span class="review-author">{review.author}</span>{/if}
    <span class="read-more">{expanded?'Show less':review.spoiler?'Contains spoilers':'Read review'}<Icon name="right" size={12}/></span>
    {#if review.url}<TextLink href={review.url} text={`View on ${review.source}`} external/>{/if}
  </footer>
</article>
{#if expansionReady}<CardExpansion {card} {origin} bind:open={expanded} label={`${review.source} review`}/>{/if}
<style>
 .review-card{position:relative;isolation:isolate;backdrop-filter:none;-webkit-backdrop-filter:none;display:flex;flex-direction:column;gap:16px;min-width:0;min-height:200px;padding:20px;border-radius:var(--media-card-corner-radius);color:var(--ink);scroll-snap-align:start;overflow-wrap:anywhere;}
 .review-context{flex-shrink:0;display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:20px;font-size:var(--text-sm);line-height:var(--leading-normal);font-weight:var(--weight-semibold);}
 .review-score,.recommendation{display:inline-flex;align-items:center;gap:6px;}
 .review-score{color:var(--rating);}.score-scale{color:var(--muted);font-weight:var(--weight-medium);}
 .recommendation{color:var(--success);}.recommendation.negative{color:var(--danger);}
 .review-date{color:rgb(255 255 255 / .65);margin-inline-start:auto;white-space:nowrap;font-weight:var(--weight-medium);font-variant-numeric:tabular-nums;}
 .review-copy{flex-shrink:0;margin-block:0;min-block-size:6.4em;min-width:0;font-size:var(--text-md);line-height:var(--leading-relaxed);font-weight:var(--weight-medium);color:rgb(255 255 255 / .8);}
 .review-copy p{margin:0;white-space:pre-line;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;line-clamp:4;overflow:hidden;}
 .spoiler-copy{color:var(--muted);}
 footer{flex-shrink:0;margin-top:auto;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:16px;font-size:var(--text-sm);font-weight:var(--weight-semibold);}
 .review-author{color:var(--muted);}
 footer :global(.chevron-link){margin-inline-start:auto;}
 .open-review{position:absolute;inset:0;z-index:1;border:0;background:transparent;border-radius:inherit;cursor:pointer;}
 footer{position:relative;z-index:2;pointer-events:none;}footer :global(a){pointer-events:auto;}
 .read-more{display:inline-flex;align-items:center;gap:2px;}.read-more :global(svg){opacity:.6;}
 .review-card{transition:transform var(--card-hover-duration,320ms) ease-out;transform-origin:center;}
 .review-card:not(:global(.promoted-card)):is(:hover,:focus-within){transform:scale(var(--media-card-hover-scale,1.03));}
 .review-card:global(.promoted-card){max-height:calc(100dvh - 64px);overflow-y:auto;overscroll-behavior:contain;width:100%;min-height:var(--expanded-card-min-height,200px);transform:none;scroll-snap-align:none;}
 .review-card:global(.card-moving){overflow:hidden;}
 .review-card:global(.card-moving) .review-copy{flex:1;min-block-size:0;overflow:hidden;}
 :global(.promoted-card) .review-copy p{display:block;-webkit-line-clamp:unset;line-clamp:unset;overflow:visible;}

 .review-card:global(.card-moving) .review-copy p{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:var(--card-visible-lines,unset);line-clamp:var(--card-visible-lines,unset);overflow:hidden;}
 .reveal-review{position:relative;z-index:2;border:0;padding:12px 0;background:none;color:var(--ink);font-weight:var(--weight-semibold);cursor:pointer;}
 @media(prefers-reduced-motion:reduce){.review-card{transition:none;}.review-card:not(:global(.promoted-card)):is(:hover,:focus-within){transform:none;}}
 @media(max-width:600px){.review-card{padding:18px;gap:14px;}}
</style>
