<!-- The new interface round every page: what is always there, and the work nobody sees. Pages only fill the content. -->
<script lang="ts">
  import { onMount, untrack, type Snippet } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Dock, Edge, Frame, screen, watchDevice } from 'coastal';
  import Picking from './card/Picking.svelte';
  import { picks } from './card/picks.svelte';
  import { analyticsVisit, configureCollection, flushObservations } from '#lib/analytics/client.js';
  import { startPresence, userStatus } from '#lib/social/status.svelte.js';
  import { refreshRouteDependencies } from '#lib/ui/client.js';
  import { installBrowserDiagnostics } from '#lib/ui/diagnostics.js';
  import type { LayoutData } from '../routes/$types';
  import { places as cards } from './card/places.svelte';
  import { Hub } from './hub/hub.svelte';
  import HubPill from './hub/HubPill.svelte';
  import HubRail from './hub/HubRail.svelte';
  import HubSide from './hub/HubSide.svelte';
  import { History } from './notes/history.svelte';
  import { told } from './notes/told';
  import { Bar, provideBar } from './search/bar.svelte';
  import SearchBar from './search/SearchBar.svelte';

  let { data, children }: { data: LayoutData; children: Snippet } = $props();
  const user = $derived(data.user);
  const name = $derived(user?.settings.profile?.displayName || user?.username || 'You');

  // The way to the pages and the search. Opening it closes the hub.
  const search = new Bar();
  provideBar(search);
  $effect(() => { if (search.open) untrack(() => hub.close()); });
  // On a phone the open search takes the whole width.
  const alone = $derived(screen.phone && search.open);

  // How the cards look is kept with the account, and read from it whenever that is.
  $effect(() => cards.take(user?.settings.cards));

  // Everything Coast tells whoever looks: the pill says it, and Activity keeps it. Read anew when the count of what is unread changes.
  let history: History | undefined = $state.raw();
  $effect(() => {
    if (!user || user.access?.libraryOnly) return;
    const now = untrack(() => new History({ runs: () => user?.role === 'admin', news: () => ({ unread: data.unreadNotifications, asks: data.friendRequestCount }), go: (href) => void goto(href) }));
    history = now; untrack(() => told.by(now));
    return () => { now.stop(); told.by(); history = undefined; };
  });

  // The hub knows what is going on, for the side, the strip and the pill alike.
  const admin = $derived(user?.role === 'admin'), restricted = $derived(user?.access?.libraryOnly === true);
  const hub = new Hub(() => user?.id, () => ({ social: data.capabilities.social && !restricted, parties: data.capabilities.parties && !restricted, requests: data.capabilities.requests && data.capabilities.screen && !restricted, admin }), () => history, { requests: () => void goto('/requests'), backstage: () => void goto('/backstage') });
  $effect(() => hub.take(user?.settings));
  const rail = $derived(hub.rail && !screen.phone && hub.may().social);
  $effect(() => { if (user) return hub.watch(() => rail); });
  const you = $derived({ id: user?.id ?? 'you', name, face: user?.settings.profile?.avatar ?? '' });

  // One watch for a device that cannot keep up, for every page.
  $effect(() => watchDevice());

  // Visits are counted under the address, as the same pages are in the classic interface.
  const collects = $derived(data.analyticsEnabled && user ? data.analyticsPeriod : null);
  $effect(() => { if (!collects) return; const actor = user?.id ?? null; untrack(() => configureCollection(actor)); return () => configureCollection(undefined); });
  $effect(() => { if (!collects) return; const visit = `${page.url.pathname}:next`; untrack(() => analyticsVisit(visit)); });
  // Going somewhere else is done with picking several.
  $effect(() => { void page.url.pathname; untrack(picks.stop); });

  $effect(() => {
    userStatus.preference = user?.settings.activityStatus ?? 'automatic';
    userStatus.sharePresence = (user?.settings.social?.sections?.presence ?? user?.settings.social?.audience ?? 'friends') !== 'private';
  });
  const present = $derived(!!user && data.capabilities.social && data.capabilities.presence);
  $effect(() => { if (present) return startPresence(() => false, () => false); });

  // The session is looked at once a minute and when the window comes back. One that ran out leads to signing in, and back here after.
  onMount(() => {
    const stop = user ? installBrowserDiagnostics() : () => {};
    const expire = () => void goto(`/login?next=${encodeURIComponent(page.url.pathname + page.url.search)}`);
    let busy = false;
    const look = () => {
      if (data.expiresAt && Date.now() > new Date(data.expiresAt).getTime()) expire();
      else if (user && !busy && document.visibilityState === 'visible') { busy = true; void refreshRouteDependencies(['session']).catch(() => {}).finally(() => { busy = false; }); }
    };
    const timer = setInterval(look, 60_000), seen = () => { if (document.visibilityState === 'visible') look(); };
    window.addEventListener('coast:auth-expired', expire);
    document.addEventListener('visibilitychange', seen);
    return () => { stop(); clearInterval(timer); window.removeEventListener('coast:auth-expired', expire); document.removeEventListener('visibilitychange', seen); };
  });
  // Someone who switched the new interface off elsewhere gets the classic one with the next page.
  $effect(() => { if (user && !data.capabilities.newInterface) location.reload(); });
</script>

<svelte:window onpagehide={() => void flushObservations()} onkeydown={search.shortcut} />
<svelte:document onvisibilitychange={() => { if (document.hidden) void flushObservations(); }} />

{#snippet content()}{@render children()}{/snippet}

{#snippet bar()}
  <Dock at="top" shown={!hub.over} whole={alone} leave={hub.rest}>
    {#snippet beside(room)}<SearchBar {room} />{/snippet}
  </Dock>
{/snippet}

{#snippet blur()}<Edge at="right" shade shown={hub.open} {rail} />{/snippet}

{#snippet side()}<HubRail {hub} there={rail && !alone} /><HubSide {hub} {you} switches={data.canSwitchProfile} />{/snippet}
{#snippet pill()}<HubPill {hub} you={{ name, art: user?.settings.profile?.avatar ?? undefined }} shown={!alone} upright={rail} />{/snippet}

{#snippet toast()}<Picking />{/snippet}

<Frame {content} {bar} {blur} hub={side} {pill} {toast} />
