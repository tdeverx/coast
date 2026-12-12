<script lang="ts">
  import {onMount,tick,untrack,type Snippet} from 'svelte';
  import {page} from '$app/state';
  import {useClock} from '#lib/ui/clock.svelte.js';
  import {upcomingEpisodeLabel} from '#lib/playback/upcoming.js';
  import type {MediaView} from '#lib/ui/types.js';
  import MediaCard from './MediaCard.svelte';
  import Shelf from './Shelf.svelte';
  import ReactionActions from './ReactionActions.svelte';
  import PlaybackCountdown from './PlaybackCountdown.svelte';
  import {overviewGesture} from '#lib/playback/overview-gesture.js';
  let {item,next,autoplay=true,autoplayQualified=true,countdownSeconds=15,fullscreen=false,visible=true,busy=false,error='',saving=false,background,progressInitial,countdownKey=0,handoffItem=null,
    playerContent,planning=page.data.capabilities?.planning===true,onexpand,onplay,onretry,onskip}:
    {item:MediaView;next:MediaView|null;autoplay?:boolean;autoplayQualified?:boolean;countdownSeconds?:number;fullscreen?:boolean;visible?:boolean;busy?:boolean;error?:string;saving?:boolean;background?:string|null;
    progressInitial?:import('#lib/progress-experiment.js').ProgressExperimentContent;countdownKey?:number;handoffItem?:MediaView|null;
    playerContent?:Snippet;planning?:boolean;onexpand:()=>void;onplay:(item:MediaView)=>void;onretry:()=>void;onskip?:(entryId:string)=>void}=$props();
  let cancelled=$state(false),desktopMode=$state<'next'|'progress'>('next'),narrowMode=$state<'next'|'progress'>('progress'),narrow=$state(false),artworkOffset=$state(64),captionSpace=$state(72);
  const mode=$derived(narrow&&!fullscreen?narrowMode:desktopMode);
  function changeMode(value:'next'|'progress'){if(narrow&&!fullscreen)narrowMode=value;else desktopMode=value;}
  const overviewHelpId=$props.id();
  type ControlState={disabled:boolean;current:string;next?:string};
  function overviewControls(node:HTMLElement,initial:ControlState){
    let revision=0;
    const update=(state:ControlState)=>{const value=state.disabled,current=++revision;void tick().then(()=>{if(current!==revision)return;for(const control of node.querySelectorAll<HTMLElement>('.continuation-cards .caption-row,.continuation-cards .badge-corner,.continuation-cards .card-menu,.continuation-cards .countdown'))control.inert=value;});};
    update(initial);return {update,destroy(){revision++;}};
  }
  let reflectProgress=$state(false);
  $effect(()=>{
    if(!visible||fullscreen){reflectProgress=false;return;}
    if(mode==='progress'||gestureFrom!==undefined){reflectProgress=true;return;}
    // Release the reflection after the same fade as its heading controls.
    const timer=setTimeout(()=>reflectProgress=false,200);
    return()=>clearTimeout(timer);
  });
  let gestureFrom=$state<'next'|'progress'>(),countdownRevision=$state(0),countdownEnded=$state(false);
  let settledMode:'next'|'progress'='next',countdownPrepared=false;
  function transitionChanged(from?:'next'|'progress'){
    gestureFrom=from;
    // Restart while hidden so the return gesture reveals a fresh countdown, without replacing
    // the countdown node or changing its digits halfway through the transition.
    if(from==='progress'){cancelled=false;countdownEnded=false;countdownRevision++;countdownPrepared=true;}
  }
  $effect(()=>{
    if(gestureFrom!==undefined)return;
    const current=mode;
    if(settledMode==='progress'&&current==='next'&&!countdownPrepared)untrack(()=>{cancelled=false;countdownEnded=false;countdownRevision++;});
    settledMode=current;countdownPrepared=false;
  });
  const upToDate=$derived(!next&&!busy&&!error);
  $effect(()=>{if(upToDate&&visible&&!fullscreen&&!handoffItem)desktopMode='progress';});
  onMount(()=>{
    const query=matchMedia('(max-width:639px)'),update=()=>narrow=query.matches;
    update();query.addEventListener('change',update);
    return()=>query.removeEventListener('change',update);
  });
  let nextHovered=$state(false),nextFocused=$state(false);
  function inNextArtwork(target:EventTarget|null){return target instanceof Element&&!!target.closest('.next-episode .art');}
  $effect(()=>{if(fullscreen||!visible||handoffItem){nextHovered=false;nextFocused=false;}});
  let logoRatio=$state(1),logoWidth=$state(544),failedLogo=$state<string>();
  const mediaTitle=$derived(item.showTitle||item.title);
  const logoSource=$derived(item.artworkSources?.show?.logo||item.logo||item.artwork?.logo);
  const titleLogo=$derived(logoSource&&logoSource!==failedLogo?logoSource:undefined);
  function loadLogo(event:Event){
    const image=event.currentTarget;
    if(image instanceof HTMLImageElement&&image.naturalHeight){logoWidth=image.naturalWidth;logoRatio=logoWidth/image.naturalHeight;}
  }
  $effect(()=>{if(fullscreen){desktopMode='next';narrowMode='progress';}});
  function measureProgress(node:HTMLElement){
    $effect(()=>{
      if(!visible||fullscreen)return;
      // Loading placeholders can have exactly the final size. Watch this row only
      // until its first real card arrives, then rely on layout changes alone.
      const measure=()=>{
        const card=node.querySelector<HTMLElement>('.rail .media-card'),artwork=card?.querySelector<HTMLElement>('.art');
        if(!card||!artwork)return;
        loading.disconnect();
        artworkOffset=artwork.getBoundingClientRect().top-node.getBoundingClientRect().top;
        captionSpace=Math.max(0,Math.round((parseFloat(getComputedStyle(card).height)-parseFloat(getComputedStyle(artwork).height))*64)/64);
      };
      const loading=new MutationObserver(measure),resizing=new ResizeObserver(measure);
      loading.observe(node,{childList:true,subtree:true});
      resizing.observe(node);
      return()=>{loading.disconnect();resizing.disconnect();};
    });
  }
  $effect(()=>{item.id;item.sequence?.entryId;countdownKey;countdownSeconds;autoplay;cancelled=false;countdownEnded=false;});
  const ready=$derived(!fullscreen&&!handoffItem&&visible&&autoplay&&!cancelled&&!error&&!!next?.available&&!next.playbackPending&&
    (next.id!==item.id||!!next.sequence&&next.sequence.entryId!==item.sequence?.entryId));
  const counting=$derived(ready&&!busy&&!saving&&mode==='next');
  $effect(()=>{if(countdownEnded&&counting&&autoplayQualified&&gestureFrom===undefined&&!nextHovered&&!nextFocused)untrack(playNext);});
  const episodeLabel=(entry:MediaView)=>`${entry.episodeNumber==null?'':`${entry.episodeNumber}. `}${entry.title}`;
  const currentCard=$derived({...item,captionTitle:'Now playing',captionSubtitle:episodeLabel(item),captionSubtitleHref:`/media/${item.id}`});
  const upcoming=$derived(handoffItem??next);
  const nextSeason=$derived(upcoming?.kind==='season'||upcoming?.kind==='episode'&&!!item.showId&&upcoming.showId===item.showId&&
    upcoming.seasonNumber!=null&&item.seasonNumber!=null&&upcoming.seasonNumber!==item.seasonNumber);
  const nextContext=$derived(upcoming?.kind==='movie'?'Next movie':nextSeason?'Next season':'Next episode');
  const clock=useClock('minute',()=>visible&&!fullscreen&&planning&&!!upcoming?.releaseDate&&!upcoming.available);
  const nextTitle=$derived(upcoming?.available?nextContext:planning?upcomingEpisodeLabel(upcoming?.releaseDate,clock.now,upcoming?.firstAiredAt)??'Unavailable':'Unavailable');
  const nextSubtitle=$derived(!upcoming?undefined:nextSeason?{
    text:upcoming.seasonNumber==null?upcoming.title:`Season ${upcoming.seasonNumber}`,href:`/media/${upcoming.seasonId??upcoming.id}`,
  }:{text:episodeLabel(upcoming),href:`/media/${upcoming.id}`});
  const nextCard=$derived(upcoming?{...upcoming,captionTitle:nextTitle,captionSubtitle:nextSubtitle?.text,captionSubtitleHref:nextSubtitle?.href}:null);
  function playNext(){if(next?.available&&!next.playbackPending){cancelled=true;onplay(next);}}
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex (Keyboard navigation belongs to this scroll region through its gesture action.) -->
<div class="next-screen" use:overviewControls={{disabled:mode==='progress'||fullscreen,current:item.sequence?.entryId??item.id,next:next?.sequence?.entryId??next?.id}} use:overviewGesture={{enabled:()=>visible&&!fullscreen&&!handoffItem,mode:()=>mode,onchange:changeMode,ontransition:transitionChanged}} role="region" aria-label="Playback overview" aria-describedby={overviewHelpId} tabindex={visible&&!fullscreen&&!handoffItem?0:undefined} class:fullscreen class:visible class:handoff={!!handoffItem} class:progress-mode={mode==='progress'} class:no-logo={!titleLogo} style:--progress-artwork-offset={`${artworkOffset}px`} style:--progress-caption-space={`${captionSpace}px`} style:--next-logo-ratio={logoRatio} style:--next-logo-natural-width={`${logoWidth}px`}>
  <span class="sr-only" id={overviewHelpId}>Use Arrow Up or Page Up for Next, and Arrow Down or Page Down for Progress. Swipe vertically to switch.</span>
  {#if background}<div class="backdrop" aria-hidden="true" style:background-image={`url(${JSON.stringify(background)})`}></div>{/if}
  <div class="continuation-cards" class:up-to-date={upToDate}>
    <header class="next-title" class:no-logo={!titleLogo} aria-hidden={fullscreen||!!handoffItem}>
      {#if titleLogo}<img src={titleLogo} alt="" onload={loadLogo} onerror={()=>failedLogo=titleLogo}/>{/if}
      <h1 class="sr-only">{mediaTitle}</h1>
    </header>
    <section class="current-section" aria-label="Now playing">
      <div class="current">
        <MediaCard item={currentCard} shape="fanart" artworkStyle="thumb" showWorkMetadata={false} linkTitle={false}
          personalise={false} onselect={onexpand} artworkContent={playerContent} fullscreenArtwork={fullscreen||!!handoffItem} artworkBorderEmphasis artworkDimmed
          showPrimaryAction={!fullscreen} primaryActionIcon="fullscreen" primaryActionLabel="Expand player" onprimaryaction={onexpand}>
          {#snippet captionAction()}<ReactionActions targetId={item.id}/>{/snippet}
        </MediaCard>
      </div>
    </section>
    {#if next||busy||error}<section class="next-episode" class:counting class:interacting={nextHovered||nextFocused} aria-label={nextTitle} aria-busy={busy}
      onpointerover={event=>{if(event.pointerType!=='touch')nextHovered=inNextArtwork(event.target);}}
      onpointerout={event=>{if(event.pointerType!=='touch')nextHovered=inNextArtwork(event.relatedTarget);}}
      onpointerleave={()=>nextHovered=false}
      onfocusin={event=>nextFocused=inNextArtwork(event.target)} onfocusout={event=>nextFocused=inNextArtwork(event.relatedTarget)}>
      {#if nextCard}
        <MediaCard item={nextCard} shape="fanart" artworkStyle="thumb" artworkPriority={nextSeason?'season-show-episode':undefined} showWorkMetadata={false} linkTitle={false} personalise={false}
          artworkBorderEmphasis artworkDimmed fullscreenArtwork={!!handoffItem}
          showPrimaryAction={nextCard.available&&!nextCard.playbackPending}
          onselect={playNext} primaryActionIcon="play" primaryActionLabel={`Play ${nextContext.toLowerCase()}`} onprimaryaction={playNext}>
          {#snippet artworkOverlay()}
            <div class="handoff-black" class:active={!!handoffItem} aria-hidden="true"></div>
            {#if !nextCard.available&&next?.sequence&&onskip&&!fullscreen&&!handoffItem}
              <button type="button" class="button skip-item" aria-label="Skip this item" disabled={busy||saving} onclick={()=>{if(next?.sequence)onskip?.(next.sequence.entryId);}}>Skip<span>this item</span></button>
            {/if}
            {#if ready}{#key `${nextCard.id}:${countdownKey}:${countdownRevision}:${countdownSeconds}`}<PlaybackCountdown seconds={countdownSeconds} paused={busy||saving||mode==='progress'||nextHovered||nextFocused} oncomplete={()=>countdownEnded=true}/>{/key}{/if}
          {/snippet}
        </MediaCard>
      {:else if busy}<div class="next-skeleton skeleton" aria-label="Loading next episode"></div>
      {:else if error}<p>{error}</p><button class="text-link" onclick={onretry}>Retry</button>
      {/if}
    </section>{/if}
  </div>
  <div class="progress-row" use:measureProgress inert={mode==='next'}>
    {#if visible&&!fullscreen}<Shelf source={{type:'progress-experiment',category:'screen',initial:progressInitial,omitIds:next?[next.id]:[]}} reflectArtwork reflectionsVisible={reflectProgress} hideEmpty={false}/>{/if}
  </div>
  {#if mode==='next'&&!fullscreen&&!handoffItem}<button type="button" class="progress-peek" aria-label="Browse Progress" onclick={event=>{event.currentTarget.closest<HTMLElement>('.next-screen')?.focus({preventScroll:true});changeMode('progress');}}></button>{/if}
</div>

<style>
  @property --overview-menu-opacity {syntax:"<number>";inherits:true;initial-value:1;}
  @property --overview-heading-opacity {syntax:"<number>";inherits:true;initial-value:0;}
  .next-screen{position:fixed;inset:0 0 var(--playback-preview-footer,0px);z-index:70;overflow:hidden;overscroll-behavior:contain;
    padding:calc(var(--next-header-bottom) + var(--next-screen-gutter)) var(--next-screen-gutter) 0;isolation:isolate;background:rgb(0 0 0 / .5);
    --next-header-bottom:calc((var(--app-header-height,64px) + var(--control-hero-height,44px)) / 2);
    --next-logo-max-height:min(clamp(112px,16vw,144px),clamp(72px,calc(100dvh - 528px),144px));
    --next-screen-gutter:clamp(20px,4vw,64px);--continuation-card-width:min(clamp(280px,30vw,420px),calc((100vw - 2 * var(--next-screen-gutter) - 32px) / 2));
    --next-mode-card-width:var(--continuation-card-width);--overview-bottom-space:0px;
    --next-group-width:min(1400px,calc(100vw - 2 * var(--next-screen-gutter)));
    --next-logo-space:min(544px,var(--next-group-width));
    --next-title-height:min(var(--next-logo-max-height),calc(var(--next-logo-space) / var(--next-logo-ratio)),calc(var(--next-logo-natural-width) / var(--next-logo-ratio)));
    --stack-card-width:min(280px,calc((100vw - 3 * var(--next-screen-gutter)) / 2));
    --stack-art-height:calc(var(--stack-card-width) * 9 / 16);
    --overview-logo-offset:0px;--stack-gap:18px;
    --overview-art-room:max(0px,calc(100dvh - var(--playback-preview-footer,0px) - var(--overview-bottom-space) - var(--next-header-bottom) - 3 * var(--next-screen-gutter) - var(--overview-logo-offset) - var(--progress-artwork-offset) - var(--progress-caption-space) - var(--stack-gap)));
    --overview-progress-height:max(0px,calc(var(--overview-art-room) - var(--stack-art-height)));
    --stack-height:calc(var(--stack-art-height) + var(--stack-gap));--peek-height:calc(var(--continuation-card-width) * 9 / 96);
    --next-card-offset:calc(var(--next-title-height) + var(--next-screen-gutter));
    --continuation-height:calc(var(--next-card-offset) + var(--next-mode-card-width) * 9 / 16 + 80px);}
  .next-screen.visible:not(.fullscreen):not(.handoff){bottom:calc(var(--playback-preview-footer,0px) + var(--overview-bottom-space));overflow:clip;touch-action:pan-x pinch-zoom;}
  .next-screen.visible:not(.fullscreen):not(.handoff) :global(:is(.sr-only,.player,.countdown .digit)){overflow:clip;}
  .next-screen.no-logo{--next-card-offset:0px;}
  .next-screen:not(.visible){visibility:hidden;pointer-events:none;}
  .backdrop{position:fixed;inset:-64px;z-index:-1;background-size:cover;background-position:center;filter:blur(40px) brightness(.4);pointer-events:none;}
  .continuation-cards{position:absolute;inset-inline:var(--next-screen-gutter);max-width:1400px;height:var(--continuation-height);margin:0 auto;
    top:calc(var(--next-header-bottom) + var(--next-screen-gutter));}
  .next-title{position:absolute;top:0;left:50%;translate:-50% 0;width:min(var(--next-logo-space),calc(var(--next-title-height) * var(--next-logo-ratio)));height:var(--next-title-height);text-align:center;}
  .next-title.no-logo{display:none;}
  .next-title img{display:block;width:100%;height:100%;object-fit:contain;object-position:center top;}
  .progress-mode{--next-logo-space:calc(var(--next-group-width) - 2 * var(--stack-card-width) - 2 * var(--next-screen-gutter));}
  section{position:absolute;top:var(--next-card-offset);left:calc(25% - var(--next-mode-card-width) / 2);width:var(--next-mode-card-width);min-width:0;display:flex;flex-direction:column;gap:14px;}
  .next-episode{left:calc(75% - var(--next-mode-card-width) / 2);}
  .continuation-cards.up-to-date .current-section{left:calc(50% - var(--next-mode-card-width) / 2);}
  .current{width:100%;}
  .continuation-cards :global(.media-card){--playback-card-ratio:16/9;}
  p{margin:0;font-size:var(--text-sm);font-weight:var(--weight-medium);}
  .progress-row{position:absolute;inset-inline:var(--next-screen-gutter);top:calc(100% - var(--peek-height) - var(--progress-artwork-offset));max-width:1400px;margin-inline:auto;--overview-row-opacity:.6;--overview-heading-opacity:0;}
  .progress-row :global(.rail > *){opacity:var(--overview-row-opacity);}
  /* Fade the three painted outputs. Opacity on the picker would isolate the glass from its backdrop. */
  .progress-row :global(.rail .artwork-overlays),.progress-row :global(.row-header .row-title),.progress-row :global(.row-header .glass),
  .progress-row :global(.row-header .layered-glass > .segment-content),
  .progress-row :global(.row-header .icon-button:not(.glass)),.progress-row :global(.row-header .availability-toggle),.progress-row :global(.shelf-reflection-layer){opacity:var(--overview-heading-opacity);}
  .progress-row :global(.content-row){margin-top:0;}
  .progress-row :global(.rail){--landscape-card-width:var(--continuation-card-width);min-height:0;overflow-y:hidden;}
  .progress-row :global(.art){width:100%;max-height:var(--overview-progress-height);}
  .progress-peek{position:absolute;inset:auto 0 0;width:100%;height:var(--peek-height);z-index:4;background:transparent;border:0;cursor:pointer;}
  .progress-mode .continuation-cards{top:calc(var(--next-header-bottom) + var(--next-screen-gutter));height:var(--stack-height);}
  .progress-mode section{left:0;top:0;width:var(--stack-card-width);}
  .progress-mode .next-title{top:calc((var(--stack-art-height) - var(--next-title-height)) / 2);}
  .progress-mode .current-section{z-index:2;}
  .progress-mode .next-episode{left:calc(100% - var(--stack-card-width));top:0;z-index:1;}
  .progress-mode .continuation-cards :global(.art){box-shadow:0 14px 28px -12px rgb(0 0 0 / .65);}
  .progress-mode .continuation-cards.up-to-date .current-section{left:0;}
  .progress-mode .continuation-cards :global(.caption-row),.progress-mode .continuation-cards :global(.badge-corner),.progress-mode .next-episode :global(.card-menu),.progress-mode .continuation-cards :global(.countdown){opacity:0;pointer-events:none;}
  .progress-mode .current{--overview-menu-opacity:0;}
  .continuation-cards :global(.sampled-primary){--card-controls-opacity:1;--card-controls-pointer-events:auto;}
  .next-episode.counting:not(.interacting) :global(.sampled-primary){--card-controls-opacity:0;--card-controls-pointer-events:none;}
  .progress-mode .progress-row{top:calc(var(--next-header-bottom) + var(--stack-height) + 2 * var(--next-screen-gutter));--overview-row-opacity:1;--overview-heading-opacity:1;}
  .progress-peek:focus-visible{outline:2px solid var(--white);outline-offset:4px;}
  .handoff-black{position:absolute;inset:0;z-index:5;border-radius:inherit;background:black;opacity:0;pointer-events:none;transition:opacity 360ms ease-out;}
  .handoff-black.active{opacity:1;}
  .handoff .current {visibility:hidden;}
  .handoff .current :global(.player){visibility:hidden;}
  .skip-item{position:absolute;inset:0;z-index:4;margin:auto;width:fit-content;height:fit-content;min-height:min(100%,var(--control-compact-height));gap:.25em;padding:3px 10px;border-radius:999px;}
  .next-skeleton{aspect-ratio:16/9;border-radius:var(--media-card-corner-radius);}
  .fullscreen,.handoff{bottom:0;}
  .fullscreen{z-index:0;overflow:hidden;background:transparent;pointer-events:none;}
  .fullscreen .backdrop,.fullscreen .next-title,.handoff .next-title,.fullscreen .next-episode,.fullscreen .progress-row,.fullscreen .current :global(.caption-row){visibility:hidden;pointer-events:none;}
  .fullscreen .current :global(.art){pointer-events:auto;}
  .next-episode.interacting :global(.countdown){opacity:0;}
  @media(max-width:767px){
    .next-screen{--next-header-bottom:calc((var(--app-header-height,64px) + var(--icon-control,22px)) / 2);--overview-bottom-space:calc(var(--segment-height) + 24px + env(safe-area-inset-bottom));}
  }
  @media(max-width:639px){
    .next-screen{--continuation-card-width:min(280px,calc(100vw - 2 * var(--next-screen-gutter)));--next-mode-card-width:min(var(--continuation-card-width),calc((100vw - 2 * var(--next-screen-gutter) - 16px) / 2));}
  }
  @media(max-width:899px){
    .next-screen{--overview-logo-offset:var(--next-card-offset);}
    .progress-mode{--next-logo-space:min(544px,var(--next-group-width));}
    .progress-mode .next-title{top:0;}
    .progress-mode .continuation-cards{height:calc(var(--next-card-offset) + var(--stack-height));}
    .progress-mode :is(.current-section,.next-episode){top:var(--next-card-offset);}
    .progress-mode .progress-row{top:calc(var(--next-header-bottom) + var(--next-card-offset) + var(--stack-height) + 2 * var(--next-screen-gutter));overflow:visible;}
  }
  @media(max-height:700px){
    .next-screen{--next-screen-gutter:clamp(12px,3dvh,20px);
      --stack-art-height:clamp(32px,calc(var(--overview-art-room) * .4),calc(var(--stack-card-width) * 9 / 16));}
    .continuation-cards :global(.media-card){
      --playback-card-height:min(calc(var(--next-mode-card-width) * 9 / 16),calc(100dvh - var(--playback-preview-footer,0px) - var(--overview-bottom-space) - var(--next-header-bottom) - var(--next-card-offset) - 2 * var(--next-screen-gutter) - var(--peek-height) - 60px));}
    .progress-mode .continuation-cards :global(.media-card){--playback-card-height:var(--stack-art-height);}
    .continuation-cards :global(.art){height:var(--playback-card-height);aspect-ratio:auto;}
    .continuation-cards :global(.art){--card-primary-size:clamp(24px,calc(var(--playback-card-height) - 6px),58px);}
    .progress-row :global(.art){--card-primary-size:min(58px,max(24px,calc(var(--overview-art-room) * .6)));}
  }
  @media(max-height:700px) and (max-width:767px){
    .next-screen{--next-header-bottom:var(--app-header-height,64px);}
  }
  @media(max-height:600px){
    .next-screen{--next-card-offset:0px;}
    .next-title{display:none;}
    .progress-row :global(.row-header){gap:6px 20px;margin-bottom:12px;}
    .progress-row :global(.row-header .identity){gap:6px 20px;}
  }
  /* Keep the picker and both sets of artwork reachable above the mobile navigation. */
  @media(max-width:767px) and (max-height:440px){
    .next-screen{--next-screen-gutter:8px;--stack-gap:0px;}
    .progress-row :global(.row-header),.progress-row :global(.row-header .identity){flex-wrap:nowrap;gap:8px;}
    .progress-row :global(.row-header){margin-bottom:8px;}
    .progress-row :global(.row-header .row-title){font-size:var(--text-md);flex:none;}
    .progress-row :global(.row-header .filters){flex:1 1 0;flex-wrap:nowrap;order:0;}
    .progress-row :global(.media-card){gap:4px;}
  }
  @media(max-width:767px) and (max-height:350px){
    .progress-row :global(.caption){flex-direction:row;align-items:baseline;justify-content:space-between;gap:8px;}
  }
  @media(max-width:399px){
    .skip-item span{display:none;}
    .next-screen:not(.progress-mode) .skip-item{right:36px;}
  }
  @media(max-width:339px){
    .next-screen:not(.progress-mode):not(.fullscreen) .continuation-cards :global(.art){--card-primary-inset:36px;--card-primary-size:36px;--text-playback-countdown:24px;}
    .next-screen:not(.progress-mode) .continuation-cards :global(:is(.sampled-primary,.countdown)){right:var(--card-primary-inset,36px);}
  }
  @media(prefers-reduced-motion:reduce){
    .handoff-black{transition:none;}
    /* The global short transition still defers a layer swap by a frame. */
    .current,.progress-row,.progress-row :global(:is(.picker-container,.segment-content,.segment-glass-backdrop,.shelf-reflection-viewport,.shelf-reflection-layer)){transition-property:none;}
  }
  :global(:is(.gesture-navigation,.gesture-restoring,.overview-resizing)) :is(.continuation-cards,section,.next-title,.progress-row,.current),
  :global(:is(.gesture-navigation,.gesture-restoring,.overview-resizing)) :global(:is(.caption-row,.badge-corner,.card-menu,.countdown,.next-episode .sampled-primary > *,.row-header .row-title,.row-header .glass,.row-header .layered-glass > .segment-content,.row-header .icon-button,.row-header .availability-toggle,.shelf-reflection-layer,.rail > *,.continuation-cards .art)){transition:none!important;}
  :global(.gesture-navigation) .continuation-cards{overflow:visible!important;}
  :global(.gesture-navigation) .next-episode :global(.sampled-primary){--card-controls-pointer-events:none;}
  @media(prefers-reduced-motion:no-preference){
    section{transition:left 500ms cubic-bezier(.2,.8,.2,1),top 500ms cubic-bezier(.2,.8,.2,1),width 500ms cubic-bezier(.2,.8,.2,1),transform 500ms cubic-bezier(.2,.8,.2,1);}
    .continuation-cards{transition:top 500ms cubic-bezier(.2,.8,.2,1),height 500ms cubic-bezier(.2,.8,.2,1),transform 320ms ease-out;}
    .current{transition:--overview-menu-opacity 200ms ease;}
    .progress-row{transition:top 500ms cubic-bezier(.2,.8,.2,1),--overview-heading-opacity 200ms ease;}
    .progress-row :global(.rail > *){transition:opacity 200ms ease;}
    .continuation-cards :global(.art){transition:transform 320ms ease-out,box-shadow 500ms cubic-bezier(.2,.8,.2,1);}
    .next-title{transition:top 500ms cubic-bezier(.2,.8,.2,1),width 500ms cubic-bezier(.2,.8,.2,1),height 500ms cubic-bezier(.2,.8,.2,1);}
    .continuation-cards :global(:is(.caption-row,.badge-corner,.card-menu,.countdown)){transition:opacity 200ms ease;}
  }
  @media(prefers-reduced-motion:no-preference) and (max-height:700px){
    .continuation-cards :global(.art){transition:height 500ms cubic-bezier(.2,.8,.2,1),transform 320ms ease-out,box-shadow 500ms cubic-bezier(.2,.8,.2,1);}
  }
</style>
