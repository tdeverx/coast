<!-- The new interface round every page: what is always there, and the work nobody sees. Pages only fill the content. -->
<script lang="ts">
  import { onMount, untrack, type Snippet } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Button, Cell, Cells, Dock, Edge, Empty, Fold, Frame, Pill, Profile, Search, Side, Stack, screen, watchDevice } from 'coastal';
  import { analyticsVisit, configureCollection, flushObservations } from '#lib/analytics/client.js';
  import { startPresence, userStatus } from '#lib/social/status.svelte.js';
  import { refreshRouteDependencies } from '#lib/ui/client.js';
  import { installBrowserDiagnostics } from '#lib/ui/diagnostics.js';
  import type { LayoutData } from '../routes/$types';
  import { places } from './places';
  import { places as cards } from './card/places.svelte';
  import type { Kind } from './card/badges';
  import Where from './card/Where.svelte';

  let { data, children }: { data: LayoutData; children: Snippet } = $props();
  const user = $derived(data.user);
  const name = $derived(user?.settings.profile?.displayName || user?.username || 'You');

  let hub = $state(false), search = $state(false), paged = $state(false), query = $state(''), wide = $state(0), over = $state(false);
  // On a phone the open search takes the whole width.
  const alone = $derived(screen.phone && search);
  const show = () => { search = true; hub = false; };
  const hide = () => { search = false; query = ''; };
  const keys = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); hide(); } };
  const here = (href: string) => page.url.pathname === href || page.url.pathname.startsWith(`${href}/`);

  // How the cards look is kept with the account, and read from it whenever that is.
  $effect(() => cards.take(user?.settings.cards));
  /** The kind of card that is being set up in the hub. */
  let making = $state<Kind>();

  // One watch for a device that cannot keep up, for every page.
  $effect(() => watchDevice());

  // Visits are counted under the address, as the same pages are in the classic interface.
  const collects = $derived(data.analyticsEnabled && user ? data.analyticsPeriod : null);
  $effect(() => { if (!collects) return; const actor = user?.id ?? null; untrack(() => configureCollection(actor)); return () => configureCollection(undefined); });
  $effect(() => { if (!collects) return; const visit = `${page.url.pathname}:next`; untrack(() => analyticsVisit(visit)); });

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

<svelte:window onpagehide={() => void flushObservations()} />
<svelte:document onvisibilitychange={() => { if (document.hidden) void flushObservations(); }} />

{#snippet content()}{@render children()}{/snippet}

{#snippet bar()}
  <Dock at="top" shown={!over} whole={alone} leave={wide}>
    {#snippet beside(room)}
      <Search open={search} {room} over={paged} label="Search and go" about="Results" hint="Search" {query} view="open" onopen={show} onclose={hide} ontype={(text) => (query = text)} onback={hide} onkeydown={keys}>
        {#snippet start(taken, into)}
          <Fold icon="menu" label="Pages" bind:open={paged} {taken} {into}>
            {#snippet children(leave)}<Stack gap="tight">{#each places as place (place.href)}<Cell icon={place.icon} label={place.name} pressed={here(place.href)} onclick={() => { leave(); void goto(place.href); }} />{/each}</Stack>{/snippet}
          </Fold>
        {/snippet}
        {#snippet children()}{/snippet}
      </Search>
    {/snippet}
  </Dock>
{/snippet}

{#snippet blur()}<Edge at="right" shade shown={hub} />{/snippet}

{#snippet side()}
  <Side label="Your hub" open={hub} onclose={() => (hub = false)}>
    {#snippet header()}<Profile {name} art={user?.settings.profile?.avatar ?? undefined} href={user ? `/profile/${user.username}` : undefined} />{/snippet}
    <Stack>
      {#if making}
        <Cells><Cell icon="left" label="Back" onclick={() => (making = undefined)} /></Cells>
        <Where kind={making} onkind={(kind) => (making = kind)} />
      {:else}
        <Empty icon="layers" title="Nothing here yet" line="Friends, parties and activity arrive here soon." />
        <Cells><Cell icon="layers" label="Cards" opens onclick={() => (making = 'film')} /><Cell icon="left" label="Classic Coast" href="/classic" /></Cells>
      {/if}
    </Stack>
  </Side>
{/snippet}

{#snippet pill()}
  <Pill label="Your hub" you={{ name, art: user?.settings.profile?.avatar ?? undefined }} pressed={hub} onclick={() => (hub = !hub)} shown={!alone} bind:width={wide} bind:over>
    {#snippet beside(connected)}<Button bare icon="close" label="Close" {connected} onclick={() => (hub = false)} />{/snippet}
  </Pill>
{/snippet}

<Frame {content} {bar} {blur} hub={side} {pill} />
