<script lang="ts">
  import { untrack } from 'svelte';
  import { invalidate } from '$app/navigation';
  import { visibleSurface } from './client-visibility';
  import { page } from '$app/state';
  import { analyticsVisit, configureCollection, flushObservations, noteShareDisclosure } from './client';
  let {enabled, period, actor, publicRead}: {enabled:boolean;period:string|null;actor:string|null;publicRead:boolean} = $props();
  let dismissed = $state(false), notice = $state<HTMLElement>();
  const scope = $derived(enabled && (actor || publicRead || page.url.pathname === '/share') &&
    !/^\/(?:login|register|invite|logout|setup|onboarding|ui-preview|home-profiles)(?:\/|$)/.test(page.url.pathname)
    ? ['coast-analytics-notice',period,actor??'guest',page.url.pathname==='/share'?'share':'browse'].join(':') : undefined);
  const isShare = $derived(page.url.pathname === '/share');
  $effect(() => {
    const id=scope, profile=actor, share=isShare;
    if (!id) return;
    try {dismissed=sessionStorage.getItem(id)==='seen';} catch {dismissed=false;}
    const activePeriod=period;
    let first=0, second=0, active=false;
    function enable() {
      if(active)return;
      cancelAnimationFrame(first);cancelAnimationFrame(second);
      first=requestAnimationFrame(()=>{second=requestAnimationFrame(()=>{
        if (active || document.hidden) return;
        const el=notice;
        if (!dismissed && (!el || !visibleSurface(el))) return;
        active=true;overlays.disconnect();document.removeEventListener('visibilitychange',enable);
        if (share) noteShareDisclosure(activePeriod);
        else configureCollection(profile);
      });});
    }
    // A modal can cover the notice on first load. Wait for an actual visible paint or dismissal.
    const overlays=new MutationObserver(()=>{if(!active)enable();});
    overlays.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
    document.addEventListener('visibilitychange',enable);
    enable();
    return ()=>{
      active=false;cancelAnimationFrame(first);cancelAnimationFrame(second);
      overlays.disconnect();document.removeEventListener('visibilitychange',enable);
      noteShareDisclosure(null);configureCollection(undefined);
    };
  });
  function dismiss(){dismissed=true;if(scope)try {sessionStorage.setItem(scope,'seen');} catch {}}
  $effect(()=>{ const path=page.url.pathname; const location=page.route.id; untrack(()=>analyticsVisit(path+':'+location)); });
  function flush(){if(document.hidden) void flushObservations();}
</script>
<svelte:window onstorage={event=>{if(event.key==='coast-analytics-policy-update')void invalidate('coast:session');}} onpagehide={()=>void flushObservations()} />
<svelte:document onvisibilitychange={flush} />
{#if scope && !dismissed}
  <aside bind:this={notice} class="analytics-notice" aria-label="Local analytics">
    <p><strong>Local analytics are enabled.</strong> {#if isShare}This server’s administrators can see when a guest opens this invitation and starts playing or reading.{:else}This Coast server records media activity and submitted searches. Administrators can view them.{/if}</p>
    <button class="text-link" type="button" onclick={dismiss}>Dismiss</button>
  </aside>
{/if}
<style>
  .analytics-notice {position:fixed;z-index:35;inset:auto var(--gutter) max(var(--gutter),env(safe-area-inset-bottom));margin-inline:auto;width:fit-content;max-width:min(40rem,calc(100% - 2 * var(--gutter)));padding:12px 16px;display:flex;align-items:center;gap:16px;background:var(--surface);color:var(--ink);border-radius:12px;font-size:var(--text-sm);}
  p{margin:0;}button{flex:none;}
</style>
