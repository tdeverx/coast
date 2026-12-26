<script lang="ts">
 import { reader as applicationReader, closeReading, retryReadingSave } from './client.svelte';
 import { holdReading } from './hold.svelte';
 import { useClient, reportFailure } from '#lib/ui/client-context.js';
 import { untrack } from 'svelte';
 import { fade } from 'svelte/transition';
 import type { ReadingLocation, ReadingSessionView } from './model';
 import { readingFraction, readingLocationLabel } from './model';
 import Dialog from '#lib/ui/components/Dialog.svelte';
 import Button from '#lib/ui/components/Button.svelte';
 import ProgressBar from '#lib/ui/components/ProgressBar.svelte';
 import OperationProgress from '#lib/ui/components/OperationProgress.svelte';
 const { preview, feedback } = useClient();
 let { example }: { example?: { title: string; state?: 'ready'|'opening'|'error'|'unsaved'|'follower' } } = $props();
 const sample = $state({ visible:false, session:null as ReadingSessionView|null, location:{format:'cbz',page:1,total:8} as ReadingLocation|null, error:'',unsaved:false });
 const reader = $derived(preview ? sample : applicationReader);
 $effect(() => {
  const value=example;if(!preview||!value)return;
  untrack(()=>{sample.visible=false;sample.session={id:'preview-reader',workId:'preview-book',kind:'book',title:value.title,format:'cbz',edition:'Preview edition',location:{format:'cbz',page:1,total:8},url:null,source:'local'};sample.location=sample.session.location;sample.error=value.state==='error'?'The preview file could not be opened.':value.state==='unsaved'?'Your last bookmark could not be saved.':'';sample.unsaved=value.state==='unsaved';});
 });
 let host=$state<HTMLElement>();
 function backdropDuration(){return typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches?0:250;}
 function close(){if(preview){sample.visible=false;return;}void closeReading().catch(()=>{/* Keep the unsaved bookmark and its retry notice visible. */});}
 const held=holdReading({
  host:()=>preview?undefined:host,
  // On a phone an e-book is set for the screen it is on. Everywhere else it opens as every other book.
  looks:surface=>applicationReader.session?.format!=='epub'?{}:surface.clientWidth<700?{single:true,room:{top:40,right:10,bottom:24,left:10}}:{},
  dismiss:close,
  told:text=>feedback.notify(text),
 });
 const loading=$derived(held.loading);
 async function turn(direction:'previous'|'next'){
  if(!preview)return held.turn(direction);
  if(example?.state&&example.state!=='ready'&&example.state!=='unsaved')return;
  const location=sample.location;if(location&&location.format!=='epub')sample.location={...location,page:Math.min(location.total,Math.max(1,location.page+(direction==='next'?1:-1)))};
 }
  reportFailure(()=>({text:reader.error,retry:reader.unsaved ? ()=>{if(preview){sample.error='';sample.unsaved=false;}else return retryReadingSave();} : undefined}));
</script>
{#if preview}<Button onclick={()=>sample.visible=true}>Open reader example</Button>{/if}
<svelte:window onkeydown={event=>{
 if(!reader.visible||event.defaultPrevented)return;
 const target=event.target;
 // The arrow keys mean nothing to a button, and the reader's window opens with the focus on one.
 const turns=event.key==='ArrowLeft'||event.key==='ArrowRight';
 if(target instanceof HTMLElement&&target.closest(turns?'input,textarea,select,[contenteditable="true"]':'input,textarea,select,button,a,[contenteditable="true"]'))return;
 if(event.key==='Escape'&&!preview){event.preventDefault();close();return;}
 if(turns){event.preventDefault();void turn(event.key==='ArrowLeft'?'previous':'next');}
}} />
{#if preview}
<Dialog bind:open={reader.visible} title={reader.session?.title??'Reader'} wide>
 <p>{example?.state==='opening'?'Opening preview…':'Preview document surface · no file or reader engine is loaded.'}</p>
 <p aria-live="polite">{example?.state==='opening'?'Opening…':readingLocationLabel(reader.location)}</p>
 <ProgressBar progress={readingFraction(reader.location)} label="Reading progress" />
</Dialog>
{:else if reader.visible}
 <!-- svelte-ignore a11y_no_noninteractive_tabindex (The physical canvas is a keyboard-controlled reading surface.) -->
 <div class="physical-reader" bind:this={host} onpointerup={event=>{if(event.target===host&&!host?.querySelector('canvas'))close();}} role="application" aria-roledescription="book reader" tabindex="0" aria-label={reader.session?.title??'Book reader'} aria-describedby="physical-reader-help" aria-busy={loading}>
  <div class="reader-dim" aria-hidden="true" transition:fade|global={{duration:backdropDuration()}}></div>
  {#if held.progress.phase==='render'}<div class="reader-blur" aria-hidden="true" transition:fade|global={{duration:backdropDuration()}}></div>{/if}
 </div>
 <span id="physical-reader-help" class="sr-only">Click to focus. Click or drag a page to turn it. Double click to read a single page. Drag outside the book to rotate, or click outside to dismiss. Use left and right arrow keys to turn pages, Escape to close, or the reading button in navigation to show the app.</span>
 <span class="sr-only" role="status">{loading?'Opening…':readingLocationLabel(reader.location)}</span>
 {#if loading&&held.progress.phase!=='render'&&!reader.error}
  <div class="reader-loading">
   <p role="status">Loading…</p>
   <OperationProgress label="Loading reader" processed={0} total={null} valueText="Loading…" />
  </div>
 {/if}
{/if}
<style>
 .physical-reader{position:fixed;inset:0;z-index:70;overflow:hidden;touch-action:none;outline:none;}
 .physical-reader :global(canvas){display:block;width:100%;height:100%;}
 .reader-dim,.reader-blur{position:absolute;inset:0;pointer-events:none;}
 .reader-dim{z-index:-1;background:color-mix(in srgb,var(--canvas) 75%,transparent);}
 .reader-blur{z-index:-2;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);}
 .reader-loading{position:fixed;inset:0;z-index:71;display:flex;flex-direction:column;justify-content:center;gap:12px;width:min(320px,calc(100% - 48px));margin:auto;pointer-events:none;text-align:center;color:var(--ink);}
 .reader-loading p{margin:0;font-weight:var(--weight-semibold);}
</style>
