<!-- The hub itself: who you are, what is going on, your friends, and Activity and Settings in its place. Goes in the hub layer. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Button, Cell, Cells, Empty, Side, Stack, Swap, Switcher, Timeline, Waiting, screen, type Person, type SidePage } from 'coastal';
  import { profilePath } from '#lib/profile/url.js';
  import { chooseStatus, userStatus } from '#lib/social/status.svelte.js';
  import type { StatusPreference } from '#lib/social/status.js';
  import Asking from '../Asking.svelte';
  import NarrowButton from '../NarrowButton.svelte';
  import Trouble from '../Trouble.svelte';
  import NoneLike from '../library/NoneLike.svelte';
  import { Looking } from '../notes/looking.svelte';
  import Proving from '../settings/yours/Proving.svelte';
  import Letting from '../settings/yours/Letting.svelte';
  import type { Hub, HubPlace } from './hub.svelte';
  import ClubFoot from '../clubs/Foot.svelte';
  import ClubTop from '../clubs/Top.svelte';
  import MixTop from '../mix/Top.svelte';
  import PlanFoot from '../planning/Foot.svelte';
  import PlanTop from '../planning/Top.svelte';
  import HubPage from './HubPage.svelte';
  import { pageOf } from './pages';
  import { statuses } from './statuses';
  import type { Switching } from '../switching/switching.svelte';
  import Hello from '../welcome/Hello.svelte';
  import type { Welcome } from '../welcome/welcome.svelte';
  import Main from './Main.svelte';
  let { hub, you, switching, welcome, over }: {
    hub: Hub;
    /** Whoever looks. */
    you: Person;
    /** Who else is in the home, when there is one. */
    switching?: Switching;
    /** What it opens with after they were away. */
    welcome: Welcome;
    /** What a `Caption` stands on where the hub is over the page. */
    over?: Snippet;
  } = $props();
  const may = $derived(hub.may()), told = $derived(hub.told());
  /** Whose profile it is. Everyone has one. */
  const own = $derived(hub.user()?.username);
  let side: Side | undefined = $state();
  /** It is on its own rows, or on the greeting that stands in their place. */
  const main = $derived(hub.open && !hub.place && !hub.beside && !hub.who), greets = $derived(main && welcome.greets);
  /** Nothing of it is made before someone opens it. */
  let opened = $state(false);
  $effect(() => { if (hub.open) { opened = true; welcome.look(); } });
  /** What someone looks for in Activity, or in Backstage's. It is gone once that closes. */
  const looking = new Looking(() => hub.told(), () => hub.feed), looks = $derived(hub.open && hub.feed);
  $effect(() => { if (looks) return looking.clear; });
  let feed: Timeline | undefined = $state(), ahead: number | undefined = $state();
  /** What is set up on the page stays in use beside it, where there is room for both. */
  const beside = $derived(hub.open && !hub.place ? hub.beside : undefined), stays = $derived((hub.place === 'list' || !!hub.beside) && !screen.narrow);
  /** Its foot stays as it is while it goes out of sight with it. */
  let lastFoot = $state.raw<Snippet>();
  $effect(() => { if (beside) lastFoot = beside.foot; });
  const ownFoot = $derived(hub.feed ? undefined : beside ? beside.foot : lastFoot);
  /** What the bell and the settings button bring, in the place of the rows. The page of a party comes there too. */
  const pages: Partial<Record<HubPlace, SidePage>> = {
    settings: { id: 'settings', title: 'Settings', content: drawn },
    activity: { id: 'activity', title: 'Activity', content: yours },
    backstage: { id: 'backstage', title: 'Backstage', content: drawn },
  };
  const inPlace = $derived.by((): SidePage | undefined => { if (!hub.open) return; if (hub.place !== 'party') return hub.under ? pages[hub.under] : beside; const page = pageOf(hub); return page && { ...page, content: drawn }; });
  /** What a line in the sidebar leads to. */
  const deeper = $derived.by((): SidePage | undefined => { const page = hub.open ? pageOf(hub) : undefined; return page && hub.place !== 'party' && !(page.id in pages) ? { ...page, content: hub.feed ? servers : drawn } : beside?.further; });
  const out = async () => { await fetch('/logout', { method: 'POST' }).catch(() => {}); location.assign('/login'); };
  // Who is in the home is only asked for once someone wants to see it.
  $effect(() => { if (hub.who) void switching?.read(); });
  /** How long Busy lasts. by hand: the morning starts at eight */
  const lengths = [{ id: 'hour', label: 'An hour', icon: 'clock' }, { id: 'tomorrow', label: 'Until tomorrow', icon: 'moon' }, { id: 'open', label: 'Until I change it', icon: 'eyeOff' }] as const;
  const ends = { hour: () => new Date(Date.now() + 3_600_000).toISOString(), tomorrow: () => { const at = new Date(); at.setDate(at.getDate() + 1); at.setHours(8, 0, 0, 0); return at.toISOString(); }, open: () => null };
  const busyFor = $derived.by(() => { const until = userStatus.quiet?.until; return !until ? 'open' : until === ends.tomorrow() ? 'tomorrow' : 'hour'; });
  const people = $derived(switching?.people(you) ?? [you]);
</script>

<svelte:window onkeydown={(event) => { if (event.key === 'Escape' && hub.open) { event.preventDefault(); hub.out(); } }} />

{#snippet drawn(_: boolean, page: SidePage)}<HubPage {hub} id={page.id} whole={page.href} />{/snippet}
{#snippet found(here: boolean)}
  <!-- Each time something else is looked for it opens at the newest of that. Only the whole says what was seen. -->
  {#key looking.what}
    {#if told?.found?.length}<Timeline bind:this={feed} label="What was found" moments={told.found} now={told.now} looked={told.now} bind:ahead shown={here && hub.open} onearlier={() => void told.further()} />
    {:else if told?.missed}<Trouble onretry={looking.again} />
    {:else if told?.found}<NoneLike onclear={looking.clear} />
    {:else}<Waiting as="tiles" />{/if}
  {/key}
{/snippet}
{#snippet yours(here: boolean)}
  {#if looking.on}{@render found(here)}
  {:else if told?.own.length}<Timeline bind:this={feed} label="Activity" moments={told.own} now={told.now} bind:looked={told.looked.activity} bind:ahead shown={here && hub.open} onearlier={() => void told.more('activity')} />
  {:else}<Empty icon="bell" title="Nothing yet" line="What happens with you and your friends shows up here." />{/if}
{/snippet}

{#snippet servers(here: boolean)}
  {#if looking.on}{@render found(here)}
  {:else if told?.backstage.length}<Timeline bind:this={feed} label="Backstage activity" moments={told.backstage} now={told.now} bind:looked={told.looked.backstage} bind:ahead shown={here && hub.open} onearlier={() => void told.more('backstage')} />
  {:else}<Empty icon="server" title="All quiet" line="What Coast does by itself, and what needs you, shows up here." />{/if}
{/snippet}

<!-- The server answers this address, not the app, so the browser has to ask for it. -->
{#snippet classic()}<Button label="Classic Coast" onclick={() => location.assign('/classic')} />{/snippet}
{#snippet finds()}{#if hub.place === 'mix'}<MixTop />{:else if hub.place === 'club'}<ClubTop {hub} />{:else}<PlanTop planning={hub.planning} />{/if}{/snippet}
<!-- A profile in someone's home follows the interface of that home, so it has no way to the classic one. -->
<Side bind:this={side} label="Your hub" start={hub.settings.account.managed ? undefined : classic} open={hub.open} onclose={stays ? undefined : hub.close} covered={hub.who} page={inPlace} preview={hub.open && (hub.place === 'planning' && hub.at.at(-1) === 'what' || hub.place === 'mix' && hub.at.length || hub.place === 'club' && !hub.at.at(-1)!.startsWith('about')) ? finds : screen.narrow ? beside?.preview : undefined} {deeper} {over} back={beside?.further?.back ?? (deeper || (hub.open && hub.place) ? hub.out : hub.return)} started={main && !welcome.greets} footed={greets || hub.place === 'planning' || (hub.place === 'club' && hub.at.at(-1) === 'new') || (!!hub.feed && ahead !== undefined) || !!beside?.footed}>
  {#snippet foot()}{#if greets}<Button label="Skip" onclick={welcome.skip} />{:else if hub.place === 'planning'}<PlanFoot {hub} />{:else if hub.place === 'club'}<ClubFoot {hub} />{:else if ownFoot}{@render ownFoot()}{:else}<Button icon="down" label={ahead ? `${ahead} new` : 'Now'} onclick={() => feed?.forward()} />{/if}{/snippet}
  {#snippet corner()}<Stack across>{#if looks && (looking.on || told?.[hub.feed === 'backstage' ? 'backstage' : 'own'].length)}<NarrowButton narrow={looking.narrow} label="Filter" />{/if}<Button bare icon="settings" label="Settings" pressed={hub.place === 'settings'} onclick={() => hub.go('settings')} /></Stack>{/snippet}
  {#snippet header()}
    <Switcher as="fan" {people} bind:value={() => switching?.value(you) ?? you.id, (id) => switching?.to(id)} bind:open={hub.who} unlock={async (id, pin) => !!switching && switching.unlock(id, pin)} statuses={may.social ? statuses : undefined} bind:status={() => userStatus.preference, (to) => void chooseStatus(to as StatusPreference)} leave={hub.room}>
      {#if may.social && userStatus.preference === 'busy'}
        <Cells title="Busy for" message="Someone who saved you a seat right now still comes through. The rest is one note afterwards.">
          {#each lengths as { id, label, icon } (id)}<Cell {icon} {label} pressed={busyFor === id} onclick={() => void chooseStatus('busy', ends[id]())} />{/each}
        </Cells>
      {/if}
      <Cells>
        {#if own}<Cell icon="user" label="View profile" href={profilePath(own)} onclick={hub.close} />{/if}
        {#if switching}<Cell icon="fullscreen" label="Who’s watching" onclick={switching.widen} />{/if}
        {#if switching?.manages}<Cell icon="friends" label="Manage profiles" opens onclick={() => hub.set(['profile'])} />{/if}
        <Cell icon="logout" label="Log out" onclick={out} />
      </Cells>
    </Switcher>
  {/snippet}
  {#if opened}<Swap fit="high" id={welcome.greets ? 'greeting' : 'main'} what={{ greets: welcome.greets }}>{#snippet children({ greets }, here)}{#if greets}<Hello {welcome} name={you.name} />{:else}<Main {hub} {welcome} {here} glide={(to) => side?.glide(to)} />{/if}{/snippet}</Swap>{/if}
</Side>
<Asking />
<Proving />
<Letting />
