<script lang="ts">
 import { onMount, tick } from 'svelte';
 import { pushState, replaceState } from '$app/navigation';
 import CountdownDigits from '#lib/ui/components/CountdownDigits.svelte';
 import LoginBackdrop from '#lib/auth/ui/LoginBackdrop.svelte';
 import MediaCard from '#lib/ui/components/MediaCard.svelte';
 import DetailOverlay from '#lib/ui/components/DetailOverlay.svelte';
 import Details from '#lib/media/Details.svelte';
 import MediaDetails from '#lib/ui/components/MediaDetails.svelte';
 import { screenPlayLabel } from '#lib/ui/labels.js';
 import { invitationItem } from '#lib/sharing/invitation-item.js';
 import { page } from '$app/state';

 import Button from '#lib/ui/components/Button.svelte';
 import { playMedia, player, alignPlayback, stopPlayback } from '#lib/playback/client.svelte.js';
 import { attachReading, closeReading, reader } from '#lib/reading/client.svelte.js';
 import type { ReadingSessionView } from '#lib/reading/model.js';
 import { ApiError, message, setPlaybackApi } from '#lib/ui/client.js';
 type Card = Awaited<ReturnType<typeof import('#lib/sharing/presentation.server.js').sharedPresentation>>;
 type Shared = Awaited<ReturnType<typeof import('#lib/sharing/service.server.js').sharedState>>;
 let card = $state<Card>(), shared = $state<Shared|null>(null), token = $state(''), busy = $state(true), error = $state('');
 type GuestCast = Omit<import('#lib/providers/contracts.js').CastMember, 'id'>[];
 let publicCast = $state<GuestCast>([]);
 const expanded = $derived(!!shared && page.state.shareDetails === shared.id);
 const item = $derived(card ? invitationItem(card) : undefined);
 let container:HTMLDivElement;
 let retryable = $state(false);
 let polling = false;
 let clock = $state<{deadline:number; expiry:string}>();
 let remaining = $state('');
 let recheckAt = 0;
 const screen = $derived(card?.kind==='movie'||card?.kind==='episode');
 function syncClock(value:Pick<Card,'expiresAt'|'serverTime'>) {
  const end=Date.parse(value.expiresAt), ms=end-Date.parse(value.serverTime);
  clock=Number.isFinite(ms)?{deadline:performance.now()+ms,expiry:value.expiresAt}:undefined;
  recheckAt=performance.now()+60_000;
  tickClock();
 }
 function tickClock(){
  const left=clock?Math.ceil((clock.deadline-performance.now())/1000):0;
  const pad=(n:number)=>String(n).padStart(2,'0');
  remaining=left>0?[Math.floor(left/3600),Math.floor(left/60)%60,left%60].map(pad).join(':'):'';
 }
 async function recheckCard(){
  if(!card||shared||busy||polling||lifetime.signal.aborted)return;
  const current=card, now=performance.now();
  if(now<recheckAt && (!clock || clock.deadline>now))return;
  polling=true;
  try{
   const next=await request<Card>('presentation',invitation());
   if(card!==current||shared||busy||lifetime.signal.aborted)return;
   if(next.id!==current.id)throw new ApiError('Open the original invitation again.',410);
   card=next;syncClock(next);
  }catch(cause){
   if(!shared&&!busy&&card===current&&!lifetime.signal.aborted){
    if(unavailable(cause)){card=undefined;error=message(cause);}
    else {clock=undefined;remaining='';recheckAt=performance.now()+15_000;}
   }
  }finally{polling=false;}
 }

 function restoreFocus(_node: HTMLElement) {
  return {destroy() {
   void tick().then(()=>{
    if (!lifetime.signal.aborted && !player.session && !reader.visible)
     container?.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]')?.focus({preventScroll:true});
   });
  }};
 }
 let readingSessionId:string|undefined;
 let readingOpening:AbortController|undefined;
 const lifetime=new AbortController();
 let preparation:Promise<void>=Promise.resolve();
 async function request<T>(path:string,body?:unknown,signal=lifetime.signal):Promise<T> {
  signal.throwIfAborted();
  const response = await fetch(`/api/share/${path}`,{signal,method:body===undefined?'GET':'POST',headers:body===undefined?{}:{'content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
  const value = await response.json().catch(() => undefined);
  if (!response.ok || !value || typeof value !== 'object') {
   const hasMessage = typeof value?.error === 'string';
   throw new ApiError(hasMessage ? value.error : 'Playback status could not be checked. Please try again.', hasMessage ? response.status : 502);
  }
  return value;
 }
 function invitation() {
  const id = page.url.searchParams.get('id');
  return token ? {token} : id !== null ? {id} : {};
 }
 function unavailable(cause:unknown) {
  return cause instanceof ApiError && [401,403,404,410].includes(cause.status);
 }
 async function loadCard() {
  busy=true;error='';retryable=false;
  try {
   const next=await request<Card>('presentation',invitation());
   lifetime.signal.throwIfAborted();
   card=next;syncClock(next);
   if (!token && !page.url.searchParams.has('id')) await refreshGrant(next.id);
  } catch(cause) {
   if (!lifetime.signal.aborted) { card=undefined;error=message(cause);retryable=!unavailable(cause); }
  } finally { if(!lifetime.signal.aborted)busy=false; }
 }
 async function refreshGrant(expected:string, credits=false) {
  const next=await request<Shared & {cast?:GuestCast}>(credits ? 'state?credits='+encodeURIComponent(expected) : 'state');
  lifetime.signal.throwIfAborted();
  if(next.id!==expected)throw new ApiError('This invitation changed. Open the original link again.',410);
  if(credits) publicCast=next.cast??[];
  shared=next;syncClock(next);
 }
 async function details() { await grant(false); }
 async function playFromCard() { await grant(true); }
 async function grant(playNow:boolean) {
  if(!card||busy)return;
  busy=true;error='';
  try {
   const expected=card.id;
   if(!shared)await request('claim',invitation());
   await refreshGrant(expected,!playNow && screen);
   if(card?.id!==expected)return;
   if(token)replaceState(location.pathname+location.search,page.state);
   token='';
   if(playNow){busy=false;await open();}
   else pushState('',{...page.state,shareDetails:expected});
  } catch(cause) {
   if(!lifetime.signal.aborted){
    error=message(cause);
    if(unavailable(cause)){shared=null;card=undefined;}
   }
  } finally { if(!lifetime.signal.aborted)busy=false; }
 }
 async function open() {
  if(lifetime.signal.aborted||busy)return;
  busy=true;error='';try {
   await preparation;
   lifetime.signal.throwIfAborted();
   if(!shared || !card)return;
   if(shared?.mediaType==='reading'){
    if(readingSessionId&&reader.session?.id===readingSessionId){reader.visible=true;return;}
    const controller=new AbortController(),signal=AbortSignal.any([lifetime.signal,controller.signal]),shareId=shared.id;
    readingOpening=controller;
    const current=()=>!signal.aborted&&shared?.id===shareId&&shared?.mediaType==='reading';
    try{
     const session=await request<ReadingSessionView>('reading',{shareId},signal);
     if(!current())controller.abort();
     else readingSessionId=session.id;
     // attachReading retires a late prepared session through its scoped shared close endpoint.
     await attachReading(session,signal);
    }finally{if(readingOpening===controller)readingOpening=undefined;}
   }else if(shared)await playMedia(shared.workId,{fromStart:true});
  } catch(cause){if(!lifetime.signal.aborted&&!(cause instanceof DOMException&&cause.name==='AbortError')){error=message(cause);if(unavailable(cause)){await stopSharedReading();shared=null;card=undefined;}}}finally{if(!lifetime.signal.aborted)busy=false;}
 }
 async function stopSharedReading(){
  readingOpening?.abort();readingOpening=undefined;
  const id=readingSessionId;
  readingSessionId=undefined;
  if(id&&reader.session?.id===id)await closeReading(true,false);
 }
 onMount(()=>{
  let releasePlaybackApi:(()=>void)|undefined;
  preparation=stopPlayback().then(()=>{if(!lifetime.signal.aborted)releasePlaybackApi=setPlaybackApi(true);});
  const fragment=new URLSearchParams(location.hash.slice(1));
  token=fragment.get('invite')??'';
  // Redact the capability immediately. A reload before claiming must never
  // silently fall back to an older share cookie in the same browser.
  if(fragment.has('invite'))replaceState(location.pathname+location.search+'#invitation',page.state);
  if (!token && (fragment.has('invite') || location.hash==='#invitation')) {
   busy=false;error='Open the original invitation link to continue.';
  } else void loadCard();
  const shown=()=>{ if(!document.hidden){ tickClock();void recheckCard(); } };
  document.addEventListener('visibilitychange',shown);
  const display=setInterval(()=>{
   if(document.hidden || expanded || player.session || reader.visible)return;
   tickClock();
   if(!shared && (!clock || !remaining))void recheckCard();
  },1000);
  const timer=setInterval(async()=>{
   if (lifetime.signal.aborted || polling) return;
   if (!shared) return;
   const shareId=shared.id;
   polling = true;
   try {
    const next = await request<Shared>('state');
    if (lifetime.signal.aborted || !shared || shared.id!==shareId) return;
    if(next.id!==shareId)throw new ApiError('This invitation changed. Open the original link again.',410);
    shared = next;syncClock(next);
    if (shared?.together && !shared.host && player.session) {
     const elapsed = shared.paused ? 0 : Math.max(0, (Date.now() - Date.parse(String(shared.updatedAt))) / 1000);
     alignPlayback({positionSeconds:Math.min(shared.durationSeconds,shared.positionSeconds+elapsed),paused:shared.paused});
    }
   } catch (cause) {
    // A temporary status failure leaves the granted stream and its buffer usable.
    if (lifetime.signal.aborted || !(cause instanceof ApiError) || !(cause.status===401||cause.status===410||shared?.mediaType==='reading'&&[403,404,409].includes(cause.status))) return;
    error = message(cause);
    await Promise.all([stopPlayback(),stopSharedReading()]);
    if (!lifetime.signal.aborted) {shared=null;card=undefined;}
   } finally {
    polling = false;
   }
  },2000);
  return ()=>{lifetime.abort();document.removeEventListener('visibilitychange',shown);clearInterval(display);clearInterval(timer);void Promise.all([stopPlayback(),stopSharedReading()]).finally(()=>releasePlaybackApi?.());};
 });

</script>
<svelte:head><title>{shared?.mediaType==='reading'?'Reading invitation':'Playback invitation'} — Coast</title><meta name="referrer" content="no-referrer" /></svelte:head>
<LoginBackdrop artwork={card?.backdrop ? [card.backdrop] : card?.poster ? [card.poster] : []}>
 <div class="auth-page access-shell">
  <div class="invitation" bind:this={container} class:wide={card?.kind==='episode'}>
   {#if card && item}
    <h1 class="sr-only">Shared invitation</h1>
    <MediaCard {item} shape={card.kind==='episode'?'fanart':card.kind==='track'?'square':'poster'}
      monochromeMissing={false} personalise={false} showPrimaryAction={screen} showArtworkMenu={false}
      onprimaryaction={screen?playFromCard:undefined} primaryActionLabel={`Play ${card.title}`} primaryActionIcon="play"
      showFriends={false} onopen={details}/>
    {#if !expanded && clock && remaining}
     <div class="expires small">
      <span aria-hidden="true">Expires in</span>
      <CountdownDigits value={remaining}/>
      <time class="sr-only" datetime={clock.expiry}>Invitation expires {new Date(clock.expiry).toLocaleString()}</time>
     </div>
    {/if}
   {/if}
   {#if busy}<p class="small" role="status">{card?'Preparing…':'Checking invitation…'}</p>{/if}
   {#if error && !expanded}
    <p class="small" role="alert">{error}</p>
    {#if !card && retryable}<Button onclick={loadCard} disabled={busy}>Try again</Button>{/if}
   {/if}
  </div>
 </div>
</LoginBackdrop>
{#snippet invitationActions()}
 <Button size="hero" icon={shared?.mediaType==='reading'?'library':'play'} onclick={open} disabled={busy || player.loading}>
  {busy?'Preparing…':shared?.mediaType==='reading'?'Read':shared?.together?'Play together':item && !('href' in item)?screenPlayLabel(item):'Play'}
 </Button>
 {#if error}<p role="alert" class="small">{error}</p>{/if}
{/snippet}
{#if expanded && card && item && shared && shared.id===card.id && !reader.visible && !player.session}
 <DetailOverlay open title={card.title} contentKey="/share" onclose={()=>history.back()}>
  <div class="detail-content" use:restoreFocus>
   {#if 'href' in item}
    <MediaDetails detailHref="/share" view={{item,invitation:true}} heroActions={invitationActions}/>
   {:else}
    <Details modal detailHref="/share" data={{item,invitation:invitationActions,trailerGrant:card.hasTrailer?card.id:undefined,cast:publicCast}}/>
   {/if}
  </div>
 </DetailOverlay>
{/if}
<style>
 .invitation {width:min(100%,clamp(170px,15vw,230px));display:grid;gap:var(--auth-gap);}
 @media(max-width:500px){.invitation{width:min(100%,160px);}}
 .invitation.wide {width:min(84vw,clamp(280px,30vw,420px));}
 .invitation p {text-align:center;}
 .expires { display:flex;align-items:center;justify-content:center;white-space:nowrap;color:var(--muted);--text-playback-countdown:var(--text-sm); }
 .detail-content {display:contents;}
</style>
