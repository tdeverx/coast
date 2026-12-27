<!-- The hub itself: who you are, what is going on, your friends, and Activity and Settings in its place. Goes in the hub layer. -->
<script lang="ts">
  import { Button, Cell, Cells, Empty, Rows, Side, Stack, Switcher, Timeline, type Person, type SidePage } from 'coastal';
  import { chooseStatus, userStatus } from '#lib/social/status.svelte.js';
  import type { StatusPreference } from '#lib/social/status.js';
  import Asking from '../Asking.svelte';
  import type { Hub, HubPlace } from './hub.svelte';
  import HubPage from './HubPage.svelte';
  import { pageOf } from './pages';
  import { statuses } from './statuses';
  let { hub, you, switches = false }: {
    hub: Hub;
    /** Whoever looks. */
    you: Person;
    /** There are other profiles to change to. */
    switches?: boolean;
  } = $props();
  const may = $derived(hub.may()), told = $derived(hub.told());
  let feed: Timeline | undefined = $state(), ahead: number | undefined = $state();
  /** What the bell and the settings button bring, in the place of the rows. The page of a party comes there too. */
  const pages: Partial<Record<HubPlace, SidePage>> = {
    settings: { id: 'settings', title: 'Settings', content: drawn },
    activity: { id: 'activity', title: 'Activity', content: yours },
  };
  const inPlace = $derived.by((): SidePage | undefined => { if (!hub.open || !hub.place) return; if (hub.place !== 'party') return pages[hub.place]; const page = pageOf(hub); return page && { ...page, content: drawn }; });
  /** What a line in the sidebar leads to. */
  const deeper = $derived.by((): SidePage | undefined => { const page = hub.open ? pageOf(hub) : undefined; return page && hub.place !== 'party' && !(page.id in pages) ? { ...page, content: drawn } : undefined; });
  const out = async () => { await fetch('/logout', { method: 'POST' }).catch(() => {}); location.assign('/login'); };
</script>

<svelte:window onkeydown={(event) => { if (event.key === 'Escape' && hub.open) { event.preventDefault(); hub.out(); } }} />

{#snippet drawn(_: boolean, page: SidePage)}<HubPage {hub} id={page.id} whole={page.href} />{/snippet}
{#snippet yours(here: boolean)}
  {#if told?.own.length}<Timeline bind:this={feed} label="Activity" moments={told.own} now={told.now} bind:looked={told.looked.activity} bind:ahead shown={here && hub.open} onearlier={() => void told.more('activity')} />
  {:else}<Empty icon="bell" title="Nothing yet" line="What happens with you and your friends shows up here." />{/if}
{/snippet}

<Side label="Your hub" open={hub.open} onclose={hub.close} covered={hub.who} page={inPlace} {deeper} back={deeper || (hub.open && hub.place === 'party') ? hub.out : undefined} footed={hub.place === 'activity' && ahead !== undefined}>
  {#snippet foot()}<Button icon="down" label={ahead ? `${ahead} new` : 'Now'} onclick={() => feed?.forward()} />{/snippet}
  {#snippet corner()}<Button bare icon="settings" label="Settings" pressed={hub.place === 'settings'} onclick={() => hub.go('settings')} />{/snippet}
  {#snippet header()}
    <Switcher people={[you]} value={you.id} bind:open={hub.who} unlock={async () => true} statuses={may.social ? statuses : undefined} bind:status={() => userStatus.preference, (to) => void chooseStatus(to as StatusPreference)} leave={hub.room}>
      <Cells>
        {#if switches}<Cell icon="friends" label="Switch profile" opens href="/home-profiles" /><Cell icon="settings" label="Manage profiles" opens href="/home-profiles?manage=1" />{/if}
        <Cell icon="logout" label="Log out" onclick={out} />
      </Cells>
    </Switcher>
  {/snippet}
  <Stack><Rows label="What’s going on" notes={[...hub.pinned, ...hub.rows]} />{#if may.social}<Rows named label="Friends" notes={hub.friends.rows} />{/if}</Stack>
</Side>
<Asking />
