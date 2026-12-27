<script lang="ts">
  import { userStatus } from '#lib/social/status.svelte.js';
  import {menuCondition,useMenuPreview} from '#lib/ui/controls/menu-preview.js';
  import {useClient, reportFailure } from '#lib/ui/client-context.js';
  import { blackFadeGradient } from '#lib/ui/materials/black-fade.js';
  const headerScrim = blackFadeGradient('top', 'var(--canvas)', 119 / 255);
  const {preview,api}=useClient();
  const fixture=preview?useMenuPreview():undefined;
  const allowed=(key:Parameters<typeof menuCondition>[0],actual:boolean)=>menuCondition(key,actual,preview,fixture);
  const previewId=$props.id();
  import {openNotifications} from '#lib/ui/panels/notifications.svelte.js';
  import {openFriends} from '#lib/ui/panels/friends.svelte.js';
  import {openStreams} from '#lib/ui/panels/streams.svelte.js';
  import Avatar from './Avatar.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import { quickAccessHome } from '#lib/settings/navigation.js';
  import { page, navigating } from '$app/state';
  import Icon from './Icon.svelte';
  import Brand from './Brand.svelte';
  import BrowseSidebar from '#lib/ui/panels/BrowseSidebar.svelte';
  import {actionOptions,actionLabels,actionIcons,actionHref,resolveAction,actionRoutes,mainPageDestination} from '#lib/actions.js';
  import type {LibrarySurface} from '#lib/library.js';
  import {goto,beforeNavigate} from '$app/navigation';
  import { reader, hideReading } from '#lib/reading/client.svelte.js';
  import { usePlayback } from '#lib/playback/context.svelte.js';
  import { playbackVisible } from '#lib/playback/visibility.js';
  const { player } = usePlayback();
  const videoOpen = $derived(!!player.session && player.session.mediaType !== 'audio' && !player.session.shareId);
  const resumeMedia = $derived(videoOpen ? player.browsing : !reader.visible);
  const mediaHomeLabel = $derived(videoOpen ? player.browsing ? 'Resume video' : 'Show app'
    : reader.visible ? 'Show app' : 'Resume reading');
  function mediaHome() {
    if (videoOpen) {
      player.browsing = !player.browsing;
      player.controlsVisible = true;
    } else if (!preview && reader.session) {
      if (reader.visible) void hideReading();
      else reader.visible = true;
    }
  }
  import SegmentedControl from './SegmentedControl.svelte';
  let { user, unread = 0, friendRequests = 0, publicBrowse = true, hasActiveLinks = false, previewBrowse = false }: { user: { username: string; role: string; settings?:import('#lib/server/db/schema.js').UserSettings; access?:import('#lib/auth/invites.js').CoastAccess } | null; unread?: number; friendRequests?:number; publicBrowse?:boolean; hasActiveLinks?:boolean; previewBrowse?:boolean } =
    $props();
  const restricted=$derived(allowed('libraryOnly',user?.access?.libraryOnly===true));
  let streamCount=$state<number|null>(null);
  const streamOwner = $derived(!preview && user?.role === 'admin' ? page.data.user?.id ?? user.username : null);
  $effect(() => {
    const owner = streamOwner;
    streamCount = null;
    if (!owner) return;
    const controller = new AbortController();
    let busy = false;
    async function readCount() {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const result = await api<{active:number|null}>('providers/streams/count', undefined, 'GET', {signal:controller.signal});
        if (!controller.signal.aborted) streamCount = result.active;
      } catch {
        if (!controller.signal.aborted) streamCount = null;
      } finally {
        busy = false;
      }
    }
    void readCount();
    const timer = setInterval(readCount, 15000);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  });
  const actionConfig=$derived({...page.data,features:{...page.data.capabilities,
    screen:allowed('screen',page.data.capabilities?.screen!==false),music:allowed('music',page.data.capabilities?.music!==false),
    game:allowed('game',page.data.capabilities?.game!==false),book:allowed('book',page.data.capabilities?.book!==false),comic:allowed('comic',page.data.capabilities?.comic!==false)},
    experimentalMusic:allowed('music',page.data.experimentalMusic),experimentalGaming:allowed('game',page.data.experimentalGaming),
    experimentalBooks:allowed('book',page.data.experimentalBooks),experimentalComics:allowed('comic',page.data.experimentalComics)});
  const actions=$derived(actionOptions(actionConfig).filter(option=>!!user||option.value==='watch'));
  let previewMedium = $state<LibrarySurface>();
  const action=$derived(previewMedium && actions.some(option => option.value === previewMedium) ? previewMedium
    : user ? resolveAction(page.url.searchParams,user.settings?.action,actionConfig) : 'watch');
  let changingAction=$state(false);
  let actionError=$state('');
  let actionRequest:AbortController|undefined;
  const actionOwner=$derived(user?.username);
  $effect(()=>{const owner=actionOwner;return()=>{if(owner!==undefined)actionRequest?.abort();};});
  $effect(()=>{
    const selected=page.url.searchParams.get('view')??page.url.searchParams.get('surface');
    if(!preview&&actions.length&&selected&&selected!==action&&actionRoutes.includes(page.url.pathname))void goto(actionHref(page.url.pathname,action,page.url.searchParams.get('q')??''),{replace:true});
  });
  let actionNavigation = 0;
  beforeNavigate(navigation => { if (!navigation.shallow) actionNavigation++; });
  async function chooseAction(value:LibrarySurface){
    if(changingAction||value===action)return;
    if(preview){previewMedium=value;return;}
    changingAction=true;actionError='';
    const controller=new AbortController();actionRequest=controller;const owner=user?.username;
    // Saving settings can refresh old route data while a new Search is entering.
    const intended = navigating.to?.url ?? page.url, navigation = actionNavigation;
    try {
      if(!preview&&user)await api('settings',{action:value},'POST',{signal:controller.signal});
      if(controller.signal.aborted||owner!==user?.username)return;
      if(!preview){
        const target = navigation === actionNavigation ? intended : navigating.to?.url ?? page.url;
        await goto(actionHref(target.pathname,value,target.searchParams.get('q')??''));
      }
    } catch { if(!controller.signal.aborted)actionError='The action could not be changed. Please try again.'; }
    finally {changingAction=false;}
  }
  reportFailure(()=>actionError);

  const nav = $derived((restricted ? [{label:'Library',href:'/library',icon:'library' as const}] : user ? [
    { label: 'For You', href: actionHref('/for-you',action), icon:'home' as const },
    { label: 'Library', href: actionHref('/library',action),icon:'library' as const },
    { label: 'Discover', href: actionHref('/discover',action),icon:'discover' as const },
    { label: 'Search', href: actionHref('/search',action),icon:'search' as const },
  ] : publicBrowse ? [{label:'Discover',href:'/discover',icon:'discover' as const},{label:'Search',href:'/search',icon:'search' as const}] : [])
    .map(item => ({...item, value: item.href.split('?')[0]})));
  const pendingPage = $derived(!preview && mainPageDestination(navigating.from?.route.id, navigating.to?.route.id));
  const navPath = $derived(pendingPage || (page.url.pathname.startsWith('/games') ? '/library' : page.url.pathname));
  const browseId = `${previewId}-browse`;
  const canChooseAction = $derived(!restricted && actions.length > 0 && nav.length > 0);
  const canBrowse = $derived(canChooseAction && (preview ? previewBrowse : !!user && page.data.capabilities?.browseSidebar === true));
  const canPlan = $derived(!!user && !restricted && allowed('planning', !!page.data.experiments.planning));
  // Only for someone who was let into it, and never for a profile of a home, which has no say over its features.
  const canGoNew = $derived(!preview && !!user && !restricted && !page.data.activeHomeProfile && page.data.settingsPolicy?.featurePermissions?.newInterface === true);
  // Over a film or a book only what belongs to it stands at the foot of the screen.
  const covered = $derived(videoOpen && !player.browsing || reader.visible);
  // The kit of the new interface comes only to someone who can go there.
  const newCoast = $derived(canGoNew ? import('#lib/ui/NewCoast.svelte') : undefined);
  let browseOpen = $state(false);
  $effect(() => { if (!canBrowse) browseOpen = false; });
  reportFailure(() => preview ? undefined : userStatus.error);
</script>

{#if !playbackVisible(player)}
  <div class="header-gradient" style:--header-scrim={headerScrim} class:chrome-hidden={!!player.session && player.session.mediaType!=='audio' && !player.paused && !player.controlsVisible} aria-hidden="true"></div>
{/if}
<header
  class:chrome-hidden={!!player.session && player.session.mediaType!=='audio' && !player.paused && !player.controlsVisible}
  inert={!!player.session && player.session.mediaType!=='audio' && !player.paused && !player.controlsVisible}
>
  <div class="header-inner content">
    <div class="action-home">
    <a class="brand-home" href={restricted?'/library':user?actionHref('/for-you',action):publicBrowse?'/discover?view=watch':'/login'} aria-label="Coast home"><Brand compact size={32} /></a>
    {#if canBrowse}
      <button type="button" class="icon-button" aria-label="Open browse menu" aria-haspopup="dialog"
        aria-expanded={browseOpen} aria-controls={browseId} onclick={() => browseOpen = true}>
        <Icon name="menu" />
      </button>
    {:else if canChooseAction}
      <Button menu align="start" triggerClass="action-trigger" label="Choose action" disabled={changingAction}>
        {#snippet trigger()}<span>{actionLabels[action]}</span><span class="action-chevron"><Icon name="right"/></span>{/snippet}
        {#each actions as option (option.value)}
          <Button item icon={actionIcons[option.value]} selection="radio" checked={option.value === action} onclick={() => chooseAction(option.value)}>{option.label}</Button>
        {/each}
      </Button>
    {/if}
    </div>
    {#if nav.length}
    <div class="primary-nav" data-seasonal-header data-sveltekit-preload-data={preview ? 'false' : 'hover'}>
      <SegmentedControl landmark="navigation" label="Primary navigation" value={navPath} options={nav}>
        {#snippet item(option)}
          <span class="nav-icon"><Icon name={option.icon} size={24}/></span>
          <span class="nav-label">{option.label}</span>
        {/snippet}
      </SegmentedControl>
    </div>
    {/if}
    <div class="account">
      {#if user}
      {#if newCoast && !covered}{#await newCoast then { default: NewCoast }}<div class="new-coast"><NewCoast /></div>{:catch}<!-- Settings → Features leads there too. -->{/await}{/if}
      {#if videoOpen || !preview && reader.session}<Button size="icon"
        label={mediaHomeLabel} title={mediaHomeLabel} onclick={mediaHome}>
        <Icon name={resumeMedia ? 'play' : 'home'} filled={false} />
      </Button>{/if}
      {#if user.role==='admin'||hasActiveLinks}
        <Button size="icon" id={preview?`${previewId}-streams`:"streams-trigger"} class="notification" label={user.role!=='admin'?'Shared links':streamCount===null?'Active streams':`Active streams, ${streamCount} active`} onclick={()=>{if(!preview)openStreams();}}>
          <Icon name="broadcast" size={21}/>
          {#if streamCount!==null&&streamCount>0}<span class="friend-count">{streamCount>99?'99+':streamCount}</span>{/if}
        </Button>
      {/if}
      {#if page.data.capabilities?.social!==false}<Button size="icon" id={preview?`${previewId}-friends`:"friends-trigger"} class="notification" label={restricted?"Invite people":friendRequests?`Friends, ${friendRequests} incoming requests`:"Friends"} onclick={()=>{if(!preview)openFriends();}}><Icon name="friends" size={21}/>{#if friendRequests}<span class="friend-count">{friendRequests>99?'99+':friendRequests}</span>{/if}</Button>{/if}
      <Button size="icon"
        id={preview?`${previewId}-notifications`:"notification-trigger"}
        class="notification"
        onclick={()=>{if(!preview)openNotifications();}}
        label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        ><Icon name="bell" size={21} />{#if unread}<i></i>{/if}</Button>
      <a class="icon-button avatar" href={quickAccessHome} aria-label="Quick access"
        aria-haspopup="dialog" onclick={event => { if (preview) event.preventDefault(); }}>
        <Avatar name={user.settings?.profile?.displayName || user.username}
          src={user.settings?.profile?.avatar} size={28}
          status={allowed('presence', page.data.capabilities?.presence === true) ? preview ? 'online' : userStatus.status : undefined}
          class="header-icon" />
      </a>
      {:else}<Button href="/login">Sign in</Button>{/if}
    </div>
  </div>
</header>

{#if canBrowse}
  <BrowseSidebar id={browseId} open={browseOpen} onclose={() => browseOpen = false} medium={action}
    options={actions} items={nav} signedIn={!!user} switching={changingAction} onmedium={chooseAction}
    requests={allowed('requests', !!page.data.capabilities?.requests)}
    planning={canPlan} />
{/if}

<style>
  header {
    position: fixed;
    inset: 0 0 auto;
    z-index: 80;
    pointer-events: none;
  }
  .header-gradient {
    position: fixed;
    inset: 0 0 auto;
    z-index: 78;
    height: var(--app-header-height, 64px);
    background: var(--header-scrim);
    pointer-events: none;
  }
  .header-inner {
    height: var(--app-header-height, 64px);
    display: grid;
    grid-template-columns: minmax(max-content, 1fr) minmax(0, max-content) minmax(max-content, 1fr);
    align-items: center;
    gap: 12px;
    padding-inline: 24px;
  }
  .header-inner > * {
    pointer-events: auto;
  }
  .action-home {display:flex;align-items:center;gap:8px;justify-self:start;}
  .action-home :global(.action-trigger) {display:inline-flex;align-items:center;justify-content:flex-start;gap:6px;min-block-size:44px;padding:0;border:0;background:transparent;color:inherit;font-size:var(--text-xl);font-weight:var(--weight-bold);line-height:var(--leading-tight);cursor:pointer;}
  .action-chevron {display:inline-flex;transform:rotate(90deg);flex-shrink:0;}
  .brand-home {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    flex: none;
  }
  header {
    transition:
      opacity var(--motion) var(--ease),
      visibility var(--motion);
  }
  .chrome-hidden {
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
  }
  .primary-nav { min-width: 0; }
  .nav-icon{display:none;}
  .account {
    grid-column: 3;
    justify-self: end;
    display: flex;
    gap: 8px;
    align-items: center;
  }
  .avatar :global(.header-icon) { background:transparent; font:inherit; }
  .avatar {
    font-size: var(--text-sm);
    font-weight: var(--weight-semibold);
  }
  .account :global(.notification) {
    position: relative;
  }
  .friend-count{position:absolute;top:0;right:0;min-width:16px;height:16px;display:grid;place-items:center;padding-inline:3px;border-radius:8px;background:var(--accent);color:var(--canvas);font-size:var(--text-sm);font-weight:var(--weight-semibold);}
  .account :global(.notification i) {
    position: absolute;
    top: 9px;
    right: 9px;
    width: 5px;
    height: 5px;
    background: var(--accent);
    border-radius: 50%;
  }
  /* The corner at the foot of the screen. Toasts stand over it, see app.css. */
  .new-coast {
    position: fixed;
    right: calc(env(safe-area-inset-right) + 24px);
    bottom: calc(env(safe-area-inset-bottom) + 24px);
  }
  @media (max-width: 767px) {
    .header-inner {
      display: flex;
      justify-content: space-between;
      padding-inline: 20px;
    }
    .primary-nav {
      position: fixed;
      inset: auto 12px calc(env(safe-area-inset-bottom) + 12px);
      width: max-content;
      max-width: calc(100% - 24px);
      margin-inline: auto;
    }
    .new-coast {
      right: 12px;
      /* On the same middle as the navigation. */
      bottom: calc(env(safe-area-inset-bottom) + 12px + var(--segment-height) / 2);
      transform: translateY(50%);
    }
    .nav-label {display:none;}
    .nav-icon{display:flex;}
    .nav-icon :global(svg path),.nav-icon :global(svg circle),.nav-icon :global(svg rect){stroke-width:2.5;}
  }
  /* The bar of what plays needs the whole width here, so it stands on top of that. */
  @media (min-width: 640px) and (max-width: 1099px) {
    :global(.player-active) .new-coast {
      bottom: calc(env(safe-area-inset-bottom) + 84px);
      transform: none;
    }
  }
</style>
