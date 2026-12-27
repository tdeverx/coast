<!-- The hub itself: who you are and switching, what is going on, and Activity, Settings and the way Backstage in its place. Goes in the hub layer. -->
<script lang="ts">
  import type { ComponentProps, Snippet } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { blurs, device, Button, Cell, Cells, Rows, Side, Stack, Swap, Switcher, Timeline, screen, theme, type NoteContent, type SidePage } from '../../coastal';
  import Asking from '../settings/Asking.svelte';
  import Proving from '../settings/Proving.svelte';
  import { finishOf } from '../materials/finishes';
  import HubPage from './HubPage.svelte';
  import { pageOf } from './pages';
  import type { Hub, HubPlace } from './sidebar.svelte';
  import { statuses } from '../settings/list.svelte';
  import { unlock } from './people';
  let { hub, first = [], rows, instead, onswitch, onlogout, faces }: {
    hub: Hub;
    /** What stands before the rest of what is going on, like what is playing. */
    first?: NoteContent[];
    /** What is going on, when that is not simply everything there is, like while it loads. */
    rows?: NoteContent[];
    /** Opens the same choice on the whole screen. Without it there is no line for that. */
    onswitch?: () => void;
    onlogout?: () => void;
    /** Where the faces in the header open to. */
    faces?: ComponentProps<typeof Switcher>['as'];
    /** Stands in the place of what is going on, or of a page, while there is nothing in it. */
    instead?: Partial<Record<'rows' | 'activity', Snippet>>;
  } = $props();
  // What someone chose for a slow device reaches every blur in the kit. Left to Coast, a device held in the hand fades what scrolls away and keeps every blur that stands, and so does one that struggles.
  const held = new MediaQuery('pointer: coarse');
  $effect(() => {
    const chosen = hub.settings.now.progressive;
    blurs.none = chosen === 'none';
    blurs.progressive = chosen !== 'off';
    blurs.away = chosen === 'on' || (chosen !== 'off' && !held.current && !device.struggles);
  });
  // What everything is made of. Untouched it is the glass the kit comes with.
  $effect(() => { const { now } = hub.settings; theme.primary = finishOf(now, 'primary'); theme.secondary = finishOf(now, 'secondary'); theme.controls = finishOf(now, 'controls'); });
  type Feed = NonNullable<Hub['feed']>;
  const feeds = $state<Partial<Record<Feed, Timeline>>>({}), ahead = $state<Partial<Record<Feed, number>>>({});
  const none = () => {};
  /** What is set up on the page, or was opened from here, stays in use beside it, where there is room for both. */
  const beside = $derived(hub.open && !hub.place ? hub.beside : undefined), stays = $derived((!!hub.beside || !!hub.along) && !screen.narrow);
  /** What the bell and the settings button bring, in the place of the rows. */
  const pages: Partial<Record<HubPlace, SidePage>> = {
    settings: { id: 'settings', title: 'Settings', content: drawn },
    activity: { id: 'activity', title: 'Activity', href: '#all-activity', content: yours },
  };
  /** What takes the place of the rows: that, or the party whose row was pressed. */
  const inPlace = $derived.by((): SidePage | undefined => { if (!hub.open) return; if (hub.place !== 'party') return hub.place ? pages[hub.place] : beside; const page = pageOf(hub); return page && { ...page, content: drawn }; });
  /** What a line in the sidebar leads to. */
  const deeper = $derived.by((): SidePage | undefined => {
    const page = hub.open ? pageOf(hub) : undefined;
    return page && hub.place !== 'party' && !(page.id in pages) ? { ...page, content: hub.feed === 'backstage' ? theirs : drawn } : undefined;
  });
  /** Activity and Settings close with their own button, a party and what is deeper have a way back. */
  const back = $derived(deeper || (hub.open && hub.place === 'party') ? hub.out : hub.return);
</script>

<svelte:window onkeydown={(event) => { if (event.key === 'Escape' && hub.open) { event.preventDefault(); hub.out(); } }} />

{#snippet drawn(_: boolean, page: SidePage)}<HubPage {hub} id={page.id} whole={page.href} />{/snippet}
{#snippet yours(here: boolean)}{#if instead}<Swap fit="high" id={instead.activity ? 'instead' : 'activity'} what={{ now: instead.activity }}>{#snippet children({ now }, counts)}{#if now}{@render now()}{:else}{@render line(here && counts)}{/if}{/snippet}</Swap>{:else}{@render line(here)}{/if}{/snippet}
{#snippet line(here: boolean)}<Timeline bind:this={feeds.activity} label="Activity" moments={hub.history.own} now={hub.history.now} bind:looked={hub.looked.activity} bind:ahead={ahead.activity} shown={here && hub.open} />{/snippet}
{#snippet theirs(here: boolean)}<Timeline bind:this={feeds.backstage} label="Backstage activity" moments={hub.history.backstage} now={hub.history.now} bind:looked={hub.looked.backstage} bind:ahead={ahead.backstage} shown={here && hub.open} />{/snippet}

<Side label="Your hub" open={hub.open} onclose={stays ? undefined : hub.close} covered={hub.who} page={inPlace} preview={screen.narrow ? beside?.preview : undefined} {deeper} {back} footed={!!hub.feed && ahead[hub.feed] !== undefined}>
  {#snippet foot()}{@const more = hub.feed && ahead[hub.feed]}<Button icon="down" label={more ? `${more} new` : 'Now'} onclick={() => hub.feed && feeds[hub.feed]?.forward()} />{/snippet}
  {#snippet corner()}<Button bare icon="settings" label="Settings" pressed={hub.place === 'settings'} onclick={() => hub.go('settings')} />{/snippet}
  {#snippet header()}
    <Switcher as={faces} people={hub.people} bind:value={hub.me} bind:open={hub.who} {unlock} bind:status={hub.status} {statuses} leave={hub.room}>
      <Cells>
        {#if onswitch}<Cell icon="fullscreen" label="Who’s watching" onclick={onswitch} />{/if}
        <Cell icon="friends" label="Manage profiles" opens onclick={() => hub.into(['profile'])} />
        <Cell icon="logout" label="Log out" onclick={onlogout ?? none} />
      </Cells>
    </Switcher>
  {/snippet}
  {#if instead?.rows}{@render instead.rows()}{:else}<Stack><Rows label="What’s going on" notes={rows ?? [...hub.alerts, ...hub.pinned, ...first, ...hub.rows]} />{#if !rows && hub.settings.now.social}<Rows named label="Friends" notes={hub.friends.rows} />{/if}</Stack>{/if}
</Side>
<Asking />
{#if !hub.managed}<Proving safe={hub.mine.safe(hub.me)} />{/if}
