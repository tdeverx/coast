<script lang="ts">
  import {userStatus,chooseStatus,sharePresence} from '#lib/social/status.svelte.js';
  import {activityStatus,preferenceLabels,statusPreferences,statusLabels,type StatusPreference} from '#lib/social/status.js';
  import {menuCondition,useMenuPreview} from '#lib/ui/controls/menu-preview.js';
  import {useClient, reportFailure } from '#lib/ui/client-context.js';
  import { blackFadeGradient } from '#lib/ui/materials/black-fade.js';
  const headerScrim = blackFadeGradient('top', 'var(--canvas)', 119 / 255);
  const {preview,api,feedback}=useClient();
  const fixture=preview?useMenuPreview():undefined;
  const allowed=(key:Parameters<typeof menuCondition>[0],actual:boolean)=>menuCondition(key,actual,preview,fixture);
  const previewId=$props.id();
  // Preview controls share the presentation, but never the signed-in account's state.
  let previewStatus = $state<typeof userStatus>({ preference:'automatic', status:'online', busy:false, error:'', sharePresence:true });
  const status = preview ? previewStatus : userStatus;
  function selectStatus(preference: StatusPreference) {
    if (!preview) return chooseStatus(preference);
    status.preference = preference;
    status.status = activityStatus(preference, Date.now(), Date.now(), Date.now());
  }
  function togglePresence() {
    if (!preview) return sharePresence(!status.sharePresence);
    status.sharePresence = !status.sharePresence;
  }
  import {openNotifications} from '#lib/ui/panels/notifications.svelte.js';
  import {openFriends} from '#lib/ui/panels/friends.svelte.js';
  import {openStreams} from '#lib/ui/panels/streams.svelte.js';
  import AccountIdentity from '#lib/auth/ui/AccountIdentity.svelte';
  import Avatar from './Avatar.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import { profilePath } from '#lib/profile/url.js';
  import { copyProfileLink } from '#lib/profile/copy-link.js';
  import { navigateMedia } from '#lib/ui/media-navigation.js';
  import { adminSettingsHome, settingsHome } from '#lib/settings/navigation.js';
  import { page, navigating } from '$app/state';
  import Icon from './Icon.svelte';
  import Brand from './Brand.svelte';
  import BrowseSidebar from '#lib/ui/panels/BrowseSidebar.svelte';
  import {actionOptions,actionLabels,actionIcons,actionHref,resolveAction,actionRoutes} from '#lib/actions.js';
  import type {LibrarySurface} from '#lib/library.js';
  import {goto,beforeNavigate} from '$app/navigation';
  import { reader, hideReading } from '#lib/reading/client.svelte.js';
  import { usePlayback } from '#lib/playback/context.svelte.js';
  const { player } = usePlayback();
  const presenceLabel = $derived(status.preference === 'automatic' ? statusLabels[status.status] : preferenceLabels[status.preference]);
  const accountStatus = $derived(status.preference !== 'automatic' ? presenceLabel
    : !preview && player.session && !player.paused ? (player.session.mediaType === 'audio' ? 'Listening' : 'Watching')
    : !preview && reader.session && reader.visible ? 'Reading'
    : presenceLabel);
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
  import { slidingPill } from '#lib/ui/materials/sliding-pill.js';
  import { liquidGlass } from '#lib/ui/materials/glass.js';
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

  const nav = $derived(restricted ? [{label:'Library',href:'/library',icon:'library' as const}] : user ? [
    { label: 'For You', href: actionHref('/for-you',action), icon:'home' as const },
    { label: 'Library', href: actionHref('/library',action),icon:'library' as const },
    { label: 'Discover', href: actionHref('/discover',action),icon:'discover' as const },
    { label: 'Search', href: actionHref('/search',action),icon:'search' as const },
  ] : publicBrowse ? [{label:'Discover',href:'/discover',icon:'discover' as const},{label:'Search',href:'/search',icon:'search' as const}] : []);
  const browseId = `${previewId}-browse`;
  const canChooseAction = $derived(!restricted && actions.length > 0 && nav.length > 0);
  const canBrowse = $derived(canChooseAction && (preview ? previewBrowse : !!user && page.data.capabilities?.browseSidebar === true));
  const canPlan = $derived(!!user && !restricted && allowed('planning', !!page.data.experiments.planning));
  let browseOpen = $state(false);
  $effect(() => { if (!canBrowse) browseOpen = false; });
  reportFailure(()=>status.error);
</script>

<div class="header-gradient" style:--header-scrim={headerScrim} class:chrome-hidden={!!player.session && player.session.mediaType!=='audio' && !player.paused && !player.controlsVisible} aria-hidden="true"></div>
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
    <nav
      use:liquidGlass
      use:slidingPill
      class="glass segmented-control"
      aria-label="Primary navigation"
    >
      {#each nav as item}<a
          href={item.href}
          class:active={page.url.pathname === item.href.split('?')[0] || (item.href.split('?')[0] === '/library' && page.url.pathname.startsWith('/games'))}
          aria-current={page.url.pathname === item.href.split('?')[0] || (item.href.split('?')[0] === '/library' && page.url.pathname.startsWith('/games')) ? 'page' : undefined}
          aria-label={item.label}><span class="nav-icon"><Icon name={item.icon} size={24}/></span><span class="nav-label">{item.label}</span></a
        >{/each}
    </nav>
    {/if}
    <div class="account">
      {#if user}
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
        ><Icon name="bell" size={21} />{#if unread}<i></i>{/if}</Button
      ><Button menu label="Account menu"
        >{#snippet trigger()}<span class="avatar"><Avatar name={page.data.homeProfileName ?? user.username}
          src={page.data.homeProfileArtwork ?? user.settings?.profile?.avatar} label="Your profile" size={28} status={page.data.capabilities?.presence===false?'offline':status.status} class="header-icon" /></span
          >{/snippet}{#snippet children()}
          {#if !restricted}
            {@const ownProfile = profilePath(user.username)}
            {@const displayName = user.settings?.profile?.displayName?.trim() || user.username}
            {@const showStatus = allowed('presence', page.data.capabilities?.presence !== false)}
            <Button menu label={showStatus ? `Profile · ${displayName} · ${accountStatus}` : `Profile · ${displayName}`}
              primaryAction={() => { if (!preview) void navigateMedia(ownProfile); }}>
              {#snippet trigger()}
                <AccountIdentity name={displayName} avatar={user.settings?.profile?.avatar}
                  detail={showStatus ? accountStatus : undefined} status={showStatus ? status.status : undefined}/>
                <span class="menu-chevron" data-menu-disclosure><Icon name="right" /></span>
              {/snippet}
              <Button item icon="user" href={ownProfile}>View profile</Button>
              <Button item icon="link" onclick={() => preview
                ? feedback.notify('Profile link copied.')
                : void copyProfileLink(user.username, feedback)}>Copy profile link</Button>
              <Button item icon="shield" href="/settings/privacy">Profile privacy</Button>
              {#if showStatus}
                <div class="menu-divider" role="separator"></div>
                <Button menu label={`Status · ${presenceLabel}`}>
                  {#snippet trigger()}
                    <span class="status-choice status-menu-icon" aria-hidden="true">
                      <span class="status-dot" data-status={status.status}></span>
                    </span>
                    <span class="menu-action-label">{presenceLabel}</span>
                    <span class="menu-chevron"><Icon name="right" /></span>
                  {/snippet}
                  {#each statusPreferences as preference}
                    <Button item selection="radio" checked={status.preference === preference} disabled={status.busy} keepOpen
                      onclick={() => void selectStatus(preference)}>
                      <span class="status-choice status-option">
                        <span class="status-choice status-menu-icon" aria-hidden="true">
                          <span class="status-dot" data-status={preference === 'automatic' ? 'online' : preference === 'invisible' ? 'offline' : preference}></span>
                        </span>
                        {preferenceLabels[preference]}
                      </span>
                    </Button>
                  {/each}
                  <div class="menu-divider" role="separator"></div>
                  <Button item icon="broadcast" checked={status.sharePresence} disabled={status.busy} keepOpen onclick={() => void togglePresence()}>Share activity</Button>
                </Button>
              {/if}
            </Button>
          {/if}
          {#if !restricted}<div class="menu-divider" role="separator"></div>{/if}
          {#if canPlan}<Button item icon="list" href="/planning">Planning · experimental</Button>{/if}
          {#if page.data.capabilities?.homeProfiles === true || page.data.activeHomeProfile}
            <Button item icon="friends" href="/home-profiles">Switch profile</Button>
          {/if}
          {#if page.data.linkedHomes}<Button item icon="link" href="/home-profiles/linked">Linked homes</Button>{/if}
          <Button item icon="settings" href={settingsHome}>Settings</Button>
          {#if user.role === 'admin' && !restricted}<Button item icon="shield" href={adminSettingsHome}
              >Admin</Button>{/if}
          <div class="menu-divider" role="separator"></div>
          <form method="POST" action="/logout" onsubmit={event=>{if(preview)event.preventDefault();}}>
            <Button type="submit" item danger keepOpen icon="logout">Sign out</Button>
          </form>{/snippet}</Button
      >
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
  .status-choice {display:inline-flex;align-items:center;gap:8px;}
  .status-menu-icon {width:var(--menu-icon-size);flex:none;justify-content:center;}
  .status-option {gap:var(--menu-item-inset);}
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
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding-inline: 24px;
  }
  .header-inner > * {
    pointer-events: auto;
  }
  .action-home {display:flex;align-items:center;gap:8px;flex-shrink:0;}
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
  nav {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
  }
  .nav-icon{display:none;}
  nav a {
    gap: 8px;
    padding-inline: 18px;
    white-space: nowrap;
  }
  .account {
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
  @media (max-width: 767px) {
    .header-inner {
      padding-inline: 20px;
    }
    nav {
      position: fixed;
      inset: auto 12px calc(env(safe-area-inset-bottom) + 12px);
      transform: none;
    }
    .nav-label{display:none;}
    .nav-icon{display:flex;}
    .nav-icon :global(svg path),.nav-icon :global(svg circle),.nav-icon :global(svg rect){stroke-width:2.5;}
    nav a {
      height:52px;
      flex: 1;
      min-width: 0;
      padding-inline: 12px;
    }
  }
</style>
