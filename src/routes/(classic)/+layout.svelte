<script lang="ts">
  import { seasonalPreview } from '#lib/seasonal/preview.js';
  import { classicRoute, mainPageDestination } from '#lib/actions.js';
  import { analyticsVisit, configureCollection, flushObservations } from '#lib/analytics/client.js';
  import { reportFailure, reportImportFailure } from '#lib/ui/client-context.js';
  import '../../app.css';
  import LoginBackdrop from '#lib/auth/ui/LoginBackdrop.svelte';
  let { data, children } = $props();
  import { reader, closeReading, hideReading } from '#lib/reading/client.svelte.js';
  import { createResource } from '#lib/ui/resource.svelte.js';
  const readerImport=createResource<typeof import('#lib/reading/Reader.svelte').default|undefined>(undefined);
  const Reader=$derived(readerImport.data);
  const readerAllowed=$derived(!!data.user||reader.session?.shared===true);
  function loadReader(){if(readerAllowed&&reader.visible&&!readerImport.busy)return readerImport.load(async()=> (await import('#lib/reading/Reader.svelte')).default);}
  $effect(()=>{const viewer=data.user?.id,shared=reader.session?.shared?reader.session.id:undefined;if((!viewer&&!shared)||!reader.visible)return;untrack(()=>{if(!readerImport.data)void loadReader();});return()=>readerImport.cancel();});
  reportImportFailure(()=>readerAllowed&&reader.visible&&readerImport.error?'The reader could not load. Reload the page to try again.':'', 'current-viewer');
  import {closeNotifications} from '#lib/ui/panels/notifications.svelte.js';
  import {closeFriends} from '#lib/ui/panels/friends.svelte.js';
  import {friendViews, linkedPanelView, selectPanelView, streamViews} from '#lib/ui/panels/location.js';
  import {notificationSegments} from '#lib/notifications/model.js';
  import {closeStreams} from '#lib/ui/panels/streams.svelte.js';
  import {startPresence,userStatus} from '#lib/social/status.svelte.js';
  import {playbackVisible} from '#lib/playback/visibility.js';
  import {syncedPlayer,pollSynced,restoreSynced,leaveSynced} from '#lib/playback/synced/client.svelte.js';
  import { isFeatureDisabled, refreshRouteDependencies } from '#lib/ui/client.js';
  import { useClient } from '#lib/ui/client-context.js';
  import { createCardTasteBatch } from '#lib/ui/card-taste-batch.js';
  import { provideCardTaste, type CardTasteTarget } from '#lib/ui/card-taste-context.js';
  import TasteInspection from '#lib/profile/TasteInspection.svelte';
  import type { CardTasteResponse } from '#lib/social/card-taste.js';
  import { installBrowserDiagnostics } from '#lib/ui/diagnostics.js';
  import { onMount, onDestroy, untrack } from 'svelte';
  import { version } from '$app/env';
  import { navigating, page, updated } from '$app/state';
  import { CLASSIC_MARK, nextPath } from '#lib/interface.js';
  import { beforeNavigate, onNavigate, goto, invalidate } from '$app/navigation';
  import { inviteProfileTarget, mediaDetailLinks } from '#lib/ui/media-navigation.js';
  import { detailPanelHref, detailPanelUrl, panelAddress } from '#lib/media/detail-target.js';
  import NotificationToasts from '#lib/ui/components/NotificationToasts.svelte';
  import { settingsTarget } from '#lib/settings/navigation.js';
  import Header from '#lib/ui/components/Header.svelte';
  import PersistentPlayer from '#lib/ui/components/PersistentPlayer.svelte';
  import { player, pausePlayback, stopPlayback } from '#lib/playback/client.svelte.js';
  const { api, preview } = useClient();
  const collectionActor = $derived(data.user?.id ?? null);
  const collectionPeriod = $derived(data.analyticsEnabled && (collectionActor || data.publicRead)
    && !/^\/(?:share|login|register|invite|logout|setup|onboarding|ui-preview|home-profiles)(?:\/|$)/.test(page.url.pathname)
    ? data.analyticsPeriod : null);
  $effect(() => {
    if (!collectionPeriod) return;
    const actor = collectionActor;
    untrack(() => configureCollection(actor));
    return () => configureCollection(undefined);
  });
  $effect(() => {
    if (!collectionPeriod) return;
    const visit = page.url.pathname + ':' + classicRoute(page.route.id);
    untrack(() => analyticsVisit(visit));
  });
  const scoreScope=$derived(data.user && data.experimentalCardTasteScores && data.tastePublication
    ? data.user.id+':'+data.tastePublication.scope : undefined);
  const scoreBatch = $derived(scoreScope ? createCardTasteBatch(fetchCardScores) : undefined);
  async function fetchCardScores(ids: string[], signal: AbortSignal): Promise<CardTasteResponse> {
    try {
      return await api<CardTasteResponse>(`profile/card-taste?ids=${ids.join(',')}`, undefined, 'GET', { signal });
    } catch (error) {
      if (!signal.aborted && isFeatureDisabled(error)) {
        scoreBatch?.dispose();
        await refreshRouteDependencies(['session']);
      }
      throw error;
    }
  }
  let cardTasteTarget = $state.raw<(CardTasteTarget & {scope:string;url:string})>();
  provideCardTaste(() => scoreBatch, target => {
    if (scoreScope) cardTasteTarget = {...target,scope:scoreScope,url:page.url.href};
  });
  $effect(() => {
    if (cardTasteTarget && (cardTasteTarget.scope !== scoreScope || cardTasteTarget.url !== page.url.href))
      cardTasteTarget = undefined;
  });
  $effect(() => {
    if (data.tastePublication) scoreBatch?.refresh(data.tastePublication.revision);
  });
  $effect(() => { const batch = scoreBatch; return () => batch?.dispose(); });
  let expiredViewer = $state<string>();
  let content: HTMLElement;
  const pendingPage = $derived(mainPageDestination(navigating.from?.route.id, navigating.to?.route.id));
  const activePanelUrl = $derived(panelAddress(page));
  const notificationViewer = $derived(data.user?.id);
  const notificationOpen = $derived(!!notificationViewer && (page.state.notificationPopover ?? activePanelUrl.searchParams.get('notifications') === 'true'));
  const friendsOpen = $derived(!!data.user && data.capabilities.social && (page.state.friendsPopover ?? activePanelUrl.searchParams.get('friends') === 'true'));
  const notificationView = $derived(notificationSegments.find(option=>option.value===activePanelUrl.searchParams.get('panelView'))?.value);
  const friendsView = $derived(linkedPanelView(activePanelUrl, data.experimentalParties ? friendViews : ['accepted','pending','invites'] as const));
  const streamsView = $derived(linkedPanelView(activePanelUrl, streamViews));
  const detailsHref = $derived(detailPanelHref(activePanelUrl, page.state));
  const settings = $derived(detailsHref ? settingsTarget(detailsHref, page.url) : null);
  const settingsHref = $derived(settings?.href);

  const notificationImport = createResource<
    typeof import('#lib/ui/components/NotificationInbox.svelte').default |
    undefined>(undefined);

  const friendsImport = createResource<
    typeof import('#lib/ui/components/FriendsPanel.svelte').default |
    undefined>(undefined);

  const NotificationInbox = $derived(notificationImport.data),
    FriendsPanel = $derived(friendsImport.data);

  let activeShareUntil = $state(untrack(() => data.activeShareUntil));
  const showStreams = $derived(data.user?.role === 'admin' || !!data.user && !!activeShareUntil);
  const streamsOpen = $derived(showStreams && (page.state.streamsPopover ?? activePanelUrl.searchParams.get('streams') === 'true'));

  $effect(() => {
    activeShareUntil = data.activeShareUntil;
  });

  $effect(() => {
    if (data.user?.role==='user' && !showStreams && page.state.streamsPopover)
      untrack(() => closeStreams());
  });

  $effect(() => {
    const expiresAt = activeShareUntil;
    if (!expiresAt || data.user?.role !== 'user') return;
    const deadline = Date.parse(expiresAt);
    const controller = new AbortController();
    let busy = false;
    async function refreshLinks() {
      if (document.hidden || busy) return;
      busy = true;
      try {
        const result = await api<{ expiresAt: string | null }>('sharing/status', undefined, 'GET', { signal: controller.signal });
        if (!controller.signal.aborted) activeShareUntil = result.expiresAt;
      } catch {
        if (!controller.signal.aborted && deadline <= Date.now()) activeShareUntil = null;
      } finally { busy = false; }
    }
    const poll = setInterval(() => void refreshLinks(), 60000);
    const expiry = setTimeout(() => void refreshLinks(), Math.max(0, deadline - Date.now()));
    document.addEventListener('visibilitychange', refreshLinks);
    return () => {
      clearInterval(poll);
      clearTimeout(expiry);
      document.removeEventListener('visibilitychange', refreshLinks);
      controller.abort();
    };
  });

  const streamsImport = createResource<
    typeof import('#lib/ui/components/StreamsPanel.svelte').default |
    undefined>(undefined);

  const StreamsPanel = $derived(streamsImport.data);

  function loadStreams() {
    if (streamsOpen && !streamsImport.busy) return streamsImport.load(async () => (await import('#lib/ui/components/StreamsPanel.svelte')).default);
  }

  $effect(() => {
    const viewer = data.user?.id;

    if (!viewer || !streamsOpen) return;

    untrack(() => {
      if (!streamsImport.data) void loadStreams();
    });

    return () => streamsImport.cancel();
  });

  reportImportFailure(() => streamsOpen && streamsImport.error
    ? 'Stream activity could not load. Reload the page to try again.'
    : '', 'current-viewer');

  const settingsImport = createResource<typeof import('#lib/settings/SettingsPanel.svelte').default | undefined>(undefined);
  const SettingsPanel = $derived(settingsImport.data);

  $effect(() => {
    if (!data.user?.id || !settingsHref) return;
    untrack(() => {
      if (!settingsImport.data) void settingsImport.load(async () => (await import('#lib/settings/SettingsPanel.svelte')).default);
    });
    return () => settingsImport.cancel();
  });

  reportImportFailure(() => !!data.user && settingsHref && settingsImport.error
    ? 'Settings could not load. Reload the page to try again.' : '', 'current-viewer');

  const detailImport = createResource<
    typeof import('#lib/media/DetailPanel.svelte').default |
    undefined>(undefined);

  const MediaDetailPanel = $derived(detailImport.data);

  const canShowDetails = $derived(!!data.user || !!inviteProfileTarget(detailsHref));

  function loadDetails() {
    if (canShowDetails && detailsHref && !settings && !detailImport.busy) return detailImport.load(async () => (await import('#lib/media/DetailPanel.svelte')).default);
  }

  $effect(() => {
    if (!canShowDetails && detailsHref) goto(detailPanelUrl(activePanelUrl), {
      shallow: true, reset: false,
      replace: true,
      state: {
        ...page.state,
        mediaDetailHref: undefined,
        mediaDetailPlaybackId: undefined,
        mediaDetailDepth: undefined,
        settingsParentDepth: undefined,
        settingsPreviousHref: undefined,
        mediaDetailFromLink: undefined,
        mediaDetailShelf: undefined
      }
    });
  });

  $effect(() => {
    const viewer = data.user?.id;
    if (!detailsHref || settings || (!viewer && !inviteProfileTarget(detailsHref))) return;

    untrack(() => {
      if (!detailImport.data) void loadDetails();
    });

    return () => detailImport.cancel();
  });

  reportImportFailure(() => canShowDetails && detailsHref && !settings && detailImport.error
    ? 'Title details could not load. Reload the page to try again.'
    : '', 'current-viewer');

  function reloadUpdatedNotifications(signal: AbortSignal): undefined {
    signal.throwIfAborted();
    const key = `coast:notifications-reload:${version}`;
    if (!preview && notificationOpen) {
      try {
        if (!window.sessionStorage.getItem(key)) {
          window.sessionStorage.setItem(key, '1');
          window.location.reload();
          return undefined;
        }
      } catch { /* Keep explicit reload available when session storage is inaccessible. */ }
    }
    throw new Error('Coast was updated. Reload the page to open Notifications.');
  }

  function loadNotifications() {
    // Layout refreshes should not retry a module the browser has already failed to import.
    if (!notificationOpen || notificationImport.busy || notificationImport.error) return;
    return notificationImport.load(async signal => {
      try {
        return (await import('#lib/ui/components/NotificationInbox.svelte')).default;
      } catch {
        signal.throwIfAborted();
        if (updated.current || await updated.check()) return reloadUpdatedNotifications(signal);
        throw new Error('Notifications could not load. Reload the page to try again.');
      }
    });
  }

  function loadFriends() {
    if (friendsOpen && !friendsImport.busy) return friendsImport.load(async () => (await import('#lib/ui/components/FriendsPanel.svelte')).default);
  }

  $effect(() => {
    if (!notificationViewer || !notificationOpen) return;

    untrack(() => {
      if (!notificationImport.data) void loadNotifications();
    });

    return () => notificationImport.cancel();
  });

  $effect(() => {
    const viewer = data.user?.id;

    if (!viewer || !friendsOpen) return;

    untrack(() => {
      if (!friendsImport.data) void loadFriends();
    });

    return () => friendsImport.cancel();
  });

  reportImportFailure(() => notificationOpen ? notificationImport.error : '', 'current-viewer');

  reportImportFailure(() => friendsOpen && friendsImport.error
    ? 'Friends could not load. Reload the page to try again.'
    : '', 'current-viewer');

  onDestroy(() => {
    for (const resource of [
      readerImport,
      streamsImport,
      detailImport,
      notificationImport,
      friendsImport
    ]) resource.dispose();
  });

  const profilePickerOpen = $derived(page.url.pathname === '/home-profiles');
  const watching = $derived(!profilePickerOpen && (!!data.user || page.url.pathname === '/share') && playbackVisible(player));
  const seasonalPreferences = $derived($seasonalPreview && $seasonalPreview.userId === data.user?.id
    ? $seasonalPreview.preferences : data.user?.settings.seasonalEffects);
  const customMix = $derived(seasonalPreferences?.mode === 'custom' ? seasonalPreferences.mix : null);
  const seasonalVisible = $derived(customMix && customMix.intensity > 0 && (
    customMix.look !== 'none' || customMix.finish !== 'none' || customMix.header !== 'none' ||
    (customMix.precipitation > 0 && (customMix.rain !== 'off' || customMix.rain2 !== 'off')) ||
    (customMix.particles > 0 && (customMix.material !== 'none' || customMix.second !== 'none'))
  ));
  const seasonalOwner = $derived(seasonalVisible && !watching && !reader.visible
    && !page.data.authArtwork && !profilePickerOpen ? data.user?.id : undefined);
  let seasonalRuntime = $state.raw<ReturnType<typeof import('../../../renderers/seasonal/index.mjs').mountSeasonalEffects>>();
  let seasonalLoadError = $state(false);
  reportImportFailure(() => seasonalOwner && seasonalLoadError ? 'Seasonal effects could not load.' : '', 'current-viewer');
  $effect(() => {
    if (!seasonalOwner) return;
    let closed = false;
    seasonalLoadError = false;
    void import('../../../renderers/seasonal/index.mjs').then(({mountSeasonalEffects}) => {
      if (!closed && customMix) seasonalRuntime = mountSeasonalEffects(customMix);
    }).catch(() => { if (!closed) seasonalLoadError = true; });
    return () => {
      closed = true;
      seasonalRuntime?.destroy();
      seasonalRuntime = undefined;
      seasonalLoadError = false;
    };
  });
  $effect(() => { if (customMix) seasonalRuntime?.update(customMix); });

  onNavigate(async (navigation) => {
    if (navigation.shallow) return;
    // These routes animate their own view changes.
    const previewRoute = classicRoute(navigation.from?.route.id);
    if ((previewRoute === '/ui-preview/login' || previewRoute === '/home-profiles') && classicRoute(navigation.to?.route.id) === previewRoute) return;
    if (player.session && player.session.mediaType !== 'audio' && !syncedPlayer.room && !player.paused) pausePlayback();
    if (navigation.to?.url.pathname === '/home-profiles' && reader.visible) await hideReading();

    if (mainPageDestination(navigation.from?.route.id, navigation.to?.route.id)) {
      // Commit as soon as the destination is ready. The main element owns the persistent sky.
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      return () => {
        const heading = content?.querySelector<HTMLElement>('.hero-copy, h1, .row-title');
        heading?.animate([{ opacity: 0.72 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' });
      };
    }

    const hero = document.querySelector<HTMLElement>('[data-hero-id]');
    if (
      !content ||
      matchMedia('(prefers-reduced-motion: reduce)').matches ||
      navigation.to?.url.pathname === `/media/${hero?.dataset.heroId}`
    )
      return;
    const authSteps = ['/login', '/register', '/invite', '/onboarding', '/home-profiles'];
    const from = authSteps.indexOf(navigation.from?.url.pathname ?? '');
    const to = authSteps.indexOf(navigation.to?.url.pathname ?? '');
    if (from >= 0 && to >= 0) {
      if (from === to) return;
      const card = content.querySelector<HTMLElement>('.auth-card');
      if (!card) return;
      const side = to > from ? 1 : -1;
      const vertical = (from === 0 || to === 0) && authSteps[from] !== '/onboarding' && authSteps[to] !== '/onboarding';
      const offset = (direction: number) => vertical
        ? { top: `${direction * card.offsetHeight * 0.24}px` }
        : { left: `${direction * 24}%` };
      await card.animate([{ ...offset(0), opacity: 1 }, { ...offset(-side), opacity: 0 }], { duration: 120, easing: 'ease-in' }).finished.catch(() => {});
      return () => { card.animate([{ ...offset(side), opacity: 0 }, { ...offset(0), opacity: 1 }], { duration: 180, easing: 'ease-out' }); };
    }
    await content
      .animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: 'ease-out' })
      .finished.catch(() => {});
    return () => {
      content.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-in' });
    };
  });
  $effect(() => {
    if (!watching) return;
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = previous;
    };
  });

  $effect(() => {
    syncedPlayer.userId = data.user?.id || '';
  });

  const presenceUserId = $derived(data.user?.id);

  const presenceEnabled = $derived(data.capabilities.presence),
    partiesEnabled = $derived(data.capabilities.parties);

  $effect(() => {
    userStatus.preference = data.user?.settings?.activityStatus ?? 'automatic';
    userStatus.sharePresence = (data.user?.settings?.social?.sections?.presence ?? data.user?.settings?.social?.audience ?? 'friends') !== 'private';
  });

  $effect(() => {
    if (!presenceUserId || !presenceEnabled) return;

    return startPresence(() => !!player.session && !player.paused, () => false, () => !!player.session);
  });

  $effect(() => {
    if (!presenceUserId || !partiesEnabled || page.url.pathname==='/share') return;

    void restoreSynced();
  });
  // By the party's id alone: every pause, play and jump replaces what is known of the party, and must not start the two seconds over.
  const partyId=$derived(syncedPlayer.room?.id);
  $effect(()=>{
    if(!presenceUserId||!partiesEnabled||!partyId)return;
    const syncTimer=setInterval(()=>void pollSynced(),2000);
    return ()=>clearInterval(syncTimer);
  });
  $effect(()=>{
    if((player.session||player.loading)&&(!data.capabilities.playback||player.session&&!(player.session.mediaType==='audio'?data.capabilities.music:data.capabilities.screen)||player.loading&&!(player.preparationMediaType==='audio'?data.capabilities.music:data.capabilities.screen)))void stopPlayback();
    if((reader.session||reader.loading)&&(!data.capabilities.reader||reader.session&&!data.capabilities[reader.session.kind]))void closeReading(true,false);
    if(syncedPlayer.room&&!data.capabilities.parties)void leaveSynced(true);
  });
  onMount(() => {
    const stopDiagnostics = data.user ? installBrowserDiagnostics() : () => {};
    const expire = () => expiredViewer = data.user?.id;
    window.addEventListener('coast:auth-expired', expire);
    let polling = false;
    function refreshSession() {
      if (data.expiresAt && Date.now() > new Date(data.expiresAt).getTime()) expire();
      else if (data.user && !polling && document.visibilityState === 'visible') {
        polling = true;
        void refreshRouteDependencies(['session'])
          .catch(() => {})
          .finally(() => {
            polling = false;
          });
      }
    }
    const timer = setInterval(refreshSession, 60000);
    const visible = () => { if (document.visibilityState === 'visible') refreshSession(); };
    document.addEventListener('visibilitychange', visible);
    return () => {
      stopDiagnostics();
      window.removeEventListener('coast:auth-expired', expire);
      document.removeEventListener('visibilitychange', visible);
      clearInterval(timer);

    };
  });
  // Whoever only now has an account gets the new interface with a fresh page, so nothing of this one is left running. A page /classic led to stays.
  // Only where the new interface has a page for the address: a page both share would come back as this one, and load afresh forever.
  $effect(() => { if (data.user && data.capabilities.newInterface && nextPath(page.url.pathname) && document.documentElement.getAttribute(CLASSIC_MARK) !== 'once') location.reload(); });
  // Signing in here leads straight to a page of the new interface, which the styles of this one would follow.
  beforeNavigate(({ to, willUnload, cancel }) => { if (!willUnload && to?.route.id?.startsWith('/(next)')) { cancel(); location.assign(to.url); } });
  reportFailure(()=>syncedPlayer.notice, undefined, 'current-viewer');
  reportFailure(() => expiredViewer && expiredViewer === data.user?.id ? {
    text: 'Your session has expired. Your current page is still here.',
    actionLabel: 'Sign in again',
    retry: () => goto(`/login?next=${encodeURIComponent(page.url.pathname + page.url.search)}`),
  } : '', undefined, 'current-viewer');
</script>

<svelte:window onstorage={event => { if (event.key === 'coast-analytics-policy-update') void invalidate('coast:session'); }}
  onpagehide={() => void flushObservations()} />
<svelte:document onvisibilitychange={() => { if (document.hidden) void flushObservations(); }} />
<svelte:head
  ><title>Coast</title><meta
    name="description"
    content="Your stories, in one place. A self-hosted media tracker and player."
  /></svelte:head
>
<div
  use:mediaDetailLinks
  data-coast-glass={data.user?.settings?.liquidGlass === false ? 'off' : 'on'}
  data-width={data.user?.settings?.fullWidth === false ? 'constrained' : 'full'}
  class:player-active={!!player.session && !profilePickerOpen}
  class:audio-active={player.session?.mediaType === 'audio'}
  class:watching
>
  {#if readerAllowed&&Reader}<Reader />{/if}
  {#if canShowDetails&&MediaDetailPanel}<MediaDetailPanel />{/if}<PersistentPlayer concealed={profilePickerOpen} />
  {#if data.user && SettingsPanel}<SettingsPanel target={settings} />{/if}
  {#if !watching}<a class="skip-link" href="#main-content">Skip to content</a>{/if}
  {#if (data.user || data.publicRead || data.publicProfiles) && !page.data.authArtwork && !['/setup', '/share', '/ui-preview/media-cards', '/home-profiles', '/home-profiles/claim'].includes(page.url.pathname)}<Header
      user={data.user}
      publicBrowse={data.publicRead}
      unread={data.unreadNotifications}
      friendRequests={data.friendRequestCount}
      hasActiveLinks={!!activeShareUntil}
    />{/if}
  <div class="page-shell" class:watching inert={watching||reader.visible} aria-hidden={watching||reader.visible}>
    <main bind:this={content} id="main-content" tabindex="-1" aria-busy={pendingPage ? true : undefined}>
      {#if page.data.authArtwork}
        <LoginBackdrop artwork={page.data.authArtwork}>
          <div class="auth-page access-shell"><div class="auth-card">{@render children()}</div></div>
        </LoginBackdrop>
      {:else}{@render children()}{/if}
    </main>
  </div>
  {#key `${data.user?.id}:${data.user?.access?.libraryOnly===true}`}
    {#if notificationOpen&&NotificationInbox}<NotificationInbox open={true} initialKind={page.state.notificationKind??activePanelUrl.searchParams.get('notificationKind')??'all'}
      initialSegment={notificationView} onselectView={value=>selectPanelView('notifications',value)} onclose={closeNotifications}/>{/if}
    {#if friendsOpen&&FriendsPanel}<FriendsPanel open={true} initialView={friendsView} onselectView={value=>selectPanelView('friends',value)} onclose={closeFriends}/>{/if}
  {/key}
  {#if streamsOpen&&StreamsPanel}
    {#key data.user?.id}<StreamsPanel open={true} isAdmin={data.user?.role==='admin'} initialView={streamsView} onselectView={value=>selectPanelView('streams',value)} onclose={closeStreams}/>{/key}
  {/if}
  {#if cardTasteTarget && cardTasteTarget.scope === scoreScope && cardTasteTarget.url === page.url.href}
    {#key cardTasteTarget}<TasteInspection workId={cardTasteTarget.workId} kind={cardTasteTarget.kind}
      inspect={cardTasteTarget} onclose={() => {cardTasteTarget = undefined;}}/>{/key}
  {/if}
  {#key data.user?.id}<NotificationToasts notifications={data.user ? data.notifications : []} rich={data.experimentalRichToasts} initialFailure={typeof page.form?.error==='string'?page.form.error:undefined} />{/key}
</div>

<style>
  .page-shell {
    position: relative;
    z-index: 2;
    min-height: 100svh;
    display: flow-root;
  }
  .page-shell.watching {
    /* Descendant image visibility cannot override a composited hidden page. */
    opacity: 0;
    pointer-events: none;
    visibility: hidden;
  }
  .player-active .page-shell {
    padding-bottom: 100px;
  }
  .page-shell::before {
    /* Keep the black canvas outside the route fade. */
    content: '';
    position: absolute;
    inset: 0;
    background: var(--canvas);
    pointer-events: none;
  }
  .page-shell:has(:global([data-hero-id]))::before {
    top: var(--active-hero-height, var(--hero-height));
  }
  main {
    position: relative;
    z-index: 1;
  }
  @media (max-width: 639px) {
    .player-active .page-shell {
      padding-bottom: 156px;
    }
  }
</style>
