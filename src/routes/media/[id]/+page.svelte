<script lang="ts">
 import { page } from '$app/state';
 import { observePresentation } from '#lib/analytics/client-visibility.js';
 import { recordDetail,leaveDetail } from '#lib/analytics/client.js';
 import RequestDialog from '#lib/ui/components/RequestDialog.svelte';
 import Button from '#lib/ui/components/Button.svelte';
 import TextLink from '#lib/ui/components/TextLink.svelte';
 import { openReading } from '#lib/reading/client.svelte.js';
 import { playMedia } from '#lib/playback/client.svelte.js';
 import { reportFailure } from '#lib/ui/client-context.js';
 import { message } from '#lib/ui/client.js';
 let failure=$state('');
 let requesting=$state(false);
 reportFailure(()=>failure);
 import Details from '#lib/media/Details.svelte';
 let {data}=$props();
 function capturePage(node:HTMLElement) {
   $effect(()=>{
     const workId=page.params.id;
     if (page.data.analyticsEnabled && workId){
       const stop=observePresentation(node,()=>recordDetail({workId}));
       return ()=>{stop();leaveDetail();};
     }
   });
 }
</script>
<svelte:head>{#if 'scoped' in data && data.scoped}<title>{data.scoped.work.title} · Coast</title>{/if}</svelte:head>
<div class="media-presentation" use:capturePage>
{#if 'scoped' in data && data.scoped}
  {@const model=data.scoped}
  <div class="content page route-content stack">
    <TextLink href="/library" text="Library" />
    <h1>{model.work.title}</h1>
    {#if model.work.year || model.work.certification}
      <p class="managed-meta">
        {#if model.work.year}<span>{model.work.year}</span>{/if}
        {#if model.work.certification}<span>{model.work.certification}</span>{/if}
      </p>
    {/if}
    {#if model.work.overview}<p>{model.work.overview}</p>{/if}
    {#if data.requests && (model.work.kind==='movie' || model.work.kind==='show' || model.work.kind==='season')}
      {@const item={id:model.work.id,title:model.work.title,kind:model.work.kind==='movie'?'movie' as const:'show' as const,
        available:true,watched:false,watchlist:false,favourite:false,collected:false,dropped:false,rating:null,
        progress:0,duration:0,playCount:0}}
      <div class="row"><Button icon="request" onclick={()=>requesting=true}>Request</Button></div>
      {#if requesting}<RequestDialog {item} bind:open={requesting} allowWatchlist={false} />{/if}
    {/if}
    {#if model.work.kind==='movie'||model.work.kind==='episode'||model.work.kind==='track'}
      <div class="row"><Button icon="play" onclick={()=>{failure='';void playMedia(model.work.id,{mediaType:model.work.kind==='track'?'audio':'video'}).catch(cause=>failure=message(cause));}}>{model.work.position>0?'Resume':'Play'}</Button></div>
    {:else if model.work.kind==='book'||model.work.kind==='comic'}
      <div class="row"><Button icon="library" onclick={()=>{failure='';void openReading(model.work.id).catch(cause=>failure=message(cause));}}>Read</Button></div>
    {:else if model.work.kind==='album'}
      <h2>Tracks</h2>
      <ul>{#each model.tracks as track (track.id)}<li><a href={'/media/'+track.id}>{track.title}</a></li>{/each}</ul>
      {#if model.next}<div class="row"><Button href={'/media/'+model.work.id+'?after='+model.next}>Next page</Button></div>{/if}
    {:else}
      <h2>Episodes</h2>
      <ul>{#each model.episodes as episode (episode.id)}<li><a href={'/media/'+episode.id}>S{episode.season} E{episode.episode} · {episode.title}</a></li>{/each}</ul>
      {#if model.next}<div class="row"><Button href={'/media/'+model.work.id+'?after='+model.next}>Next page</Button></div>{/if}
    {/if}
  </div>
{:else}<Details {data}/>{/if}
</div>

<style>
  .media-presentation {display:contents;}
  .managed-meta { display:flex; flex-wrap:wrap; gap:var(--media-metadata-gap); color:var(--muted); font-size:var(--text-sm); }
</style>
