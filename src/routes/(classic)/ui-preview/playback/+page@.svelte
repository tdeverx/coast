<script lang="ts">
  import '../../../../app.css';
  import {providePreviewClient} from '#lib/ui/client-context.js';
  import NextEpisodeScreen from '#lib/ui/components/NextEpisodeScreen.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import Toggle from '#lib/ui/components/Toggle.svelte';
  import SegmentedControl from '#lib/ui/components/SegmentedControl.svelte';
  import {onDestroy} from 'svelte';
  import {page} from '$app/state';
  import type {MediaView} from '#lib/ui/types.js';
  providePreviewClient(async(input)=>{const url=new URL(String(input),'http://preview.invalid');return Response.json(url.pathname.includes('progress/experiment')?{view:url.searchParams.get('view')??'continue',kind:'all',scope:'all',category:'screen',page:1,pages:1,total:progress.length,items:progress,availableViews:['continue','next','paused','watchlist','favourites']}:{items:[],friends:[],total:0});});

  let demoHost:HTMLDivElement;
  function measureBar(node:HTMLElement){const measure=()=>demoHost?.style.setProperty('--playback-preview-footer',`${node.getBoundingClientRect().height+parseFloat(getComputedStyle(node).bottom)+16}px`);const observer=new ResizeObserver(measure);observer.observe(node);window.addEventListener('resize',measure);measure();return {destroy(){observer.disconnect();window.removeEventListener('resize',measure);}};}
  let handoffTimer:ReturnType<typeof setTimeout>|undefined;
  onDestroy(()=>clearTimeout(handoffTimer));
  let expanded=$state(false),autoplay=$state(false),missing=$state(false),upcoming=$state(false),revision=$state(0),episodeNumber=$state(3);
  let upToDate=$state(false),handoffItem=$state<MediaView|null>(null);
  let nextType=$state('episode');
  let releaseTiming=$state('days');
  const releaseReference=Date.now();

  const artwork='https://image.tmdb.org/t/p/w1280/ajztm40qDPqMONaSJhQ2PaNe2Xd.jpg';
  const item=$derived<MediaView>({id:'00000000-0000-4000-8000-000000000003',kind:'episode',title:episodeNumber===3?'Reckoning':'Aldhani',showTitle:'Andor',
    showId:'00000000-0000-4000-8000-000000000001',seasonId:'00000000-0000-4000-8000-000000000002',seasonNumber:1,episodeNumber,
    overview:'',backdrop:artwork,logo:'/api/v1/artwork/tmdb/w780/2vyPbpZVYkYAzU8QqyGi6EmawB5.png?variant=logo-v1',artwork:{thumb:artwork},available:true,progress:2200,duration:2400,runtimeMinutes:40,watched:false,playCount:0,watchlist:false,favourite:false,collected:false,dropped:false,rating:4.5});
  const sampleNext=$derived<MediaView>({...item,id:'00000000-0000-4000-8000-000000000004',kind:nextType==='movie'?'movie':'episode',
    title:nextType==='movie'?'Dune':episodeNumber===3?'Aldhani':'The Axe Forgets',
    showId:nextType==='movie'?undefined:item.showId,showTitle:nextType==='movie'?undefined:item.showTitle,
    episodeNumber:nextType==='movie'?undefined:nextType==='season'?1:episodeNumber+1,seasonNumber:nextType==='movie'?undefined:nextType==='season'?2:1,
    artwork:nextType==='movie'?{thumb:'https://image.tmdb.org/t/p/w780/xS0g3s4blsiPmtpjjb7chFjI1ip.jpg'}:item.artwork,
    artworkSources:nextType==='season'?{season:{thumb:artwork}}:undefined,
    progress:0,available:!missing&&!upcoming,releaseDate:upcoming?new Date(releaseReference+3*(releaseTiming==='hours'?3600000:86400000)).toISOString().slice(0,10):null,
    firstAiredAt:upcoming&&releaseTiming==='hours'?new Date(releaseReference+3*3600000).toISOString():null});
  const next=$derived(upToDate?null:sampleNext);
  const progress=$derived([...(upToDate?[]:[sampleNext]),{...item,id:'00000000-0000-4000-8000-000000000005',kind:'movie' as const,title:'Dune',showTitle:undefined,showId:undefined,episodeNumber:undefined,backdrop:'https://image.tmdb.org/t/p/w780/xS0g3s4blsiPmtpjjb7chFjI1ip.jpg',artwork:{thumb:'https://image.tmdb.org/t/p/w780/xS0g3s4blsiPmtpjjb7chFjI1ip.jpg'}}]);
  async function playNext(){if(missing||upcoming||upToDate||handoffItem)return;handoffItem=sampleNext;await new Promise(resolve=>handoffTimer=setTimeout(resolve,600));episodeNumber++;expanded=true;autoplay=false;handoffItem=null;}
</script>

<svelte:head><title>Next episode · Coast preview</title></svelte:head>
<div class="demo-root" bind:this={demoHost}>
  <NextEpisodeScreen {item} {next} {autoplay} countdownSeconds={page.data.user?.settings.autoplayCountdownSeconds??15} planning={upcoming} fullscreen={expanded&&!handoffItem} {handoffItem} countdownKey={revision} background={artwork} progressInitial={{view:'continue',kind:'all',scope:'all',category:'screen',page:1,pages:1,total:progress.length,items:progress,availableViews:['continue','next','paused','watchlist','favourites']}}
    onexpand={()=>expanded=true} onplay={playNext} onretry={()=>{}}>
    {#snippet playerContent()}<video class="preview-video" autoplay muted loop playsinline poster={artwork} src="/ui-preview/playback/clip" aria-label="Preview playback"></video>{/snippet}
  </NextEpisodeScreen>
</div>
<aside class="demo-controls" use:measureBar>
  <span class="demo-label">Design preview</span>
  <SegmentedControl label="Next card type" value={nextType} options={[{value:'episode',label:'Episode'},{value:'season',label:'Season'},{value:'movie',label:'Movie'}]} onchange={value=>{nextType=value;upToDate=false;revision++;}}/>
  <Toggle label="Autoplay" checked={autoplay} onchange={value=>{autoplay=value;revision++;}}>Autoplay</Toggle>
  <Toggle label={`Next ${nextType} missing`} checked={missing} onchange={value=>{missing=value;if(value){upcoming=false;upToDate=false;}revision++;}}>Missing {nextType}</Toggle>
  <Toggle label="Upcoming release" checked={upcoming} onchange={value=>{upcoming=value;if(value){missing=false;upToDate=false;}revision++;}}>Upcoming</Toggle>
  {#if upcoming}<SegmentedControl label="Release timing" value={releaseTiming} options={[{value:'days',label:'Days'},{value:'hours',label:'Hours'}]} onchange={value=>{releaseTiming=value;revision++;}}/>{/if}
  <Toggle label="Up to date" checked={upToDate} onchange={value=>{upToDate=value;if(value){upcoming=false;missing=false;}revision++;}}>Up to date</Toggle>
  <Button onclick={()=>{expanded=false;revision++;}}>Show credits screen</Button>
</aside>

<style>
  .preview-video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;}
  .demo-root{--playback-preview-footer:88px;}
  .demo-controls{position:fixed;inset:auto 16px 16px;z-index:100;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:12px;background:rgb(0 0 0 / .8);border-radius:24px;padding:12px;}
  .demo-controls :global(.toggle){display:flex;align-items:center;gap:8px;font-size:var(--text-sm);}
  .demo-label{font-size:inherit;opacity:.7;}
  @media(width<768px){.demo-controls{bottom:calc(76px + env(safe-area-inset-bottom));}}
  @media(prefers-reduced-motion:reduce){.preview-video{transition:none;}}
</style>
