<!-- The hub itself: who you are and switching, what is going on, and Activity, Settings and the way Backstage in its place. Goes in the hub layer. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Button, Cell, Cells, Rows, Side, Stack, Swap, Switcher, Timeline, type NoteContent, type SidePage } from '../../coastal';
  import Everyone from '../friends/Everyone.svelte';
  import One from '../friends/One.svelte';
  import Asking from '../settings/Asking.svelte';
  import Mini from '../settings/Mini.svelte';
  import Quick from '../settings/server/Quick.svelte';
  import { titleOf } from '../settings/titles';
  import Yours from '../settings/yours/Yours.svelte';
  import type { Hub, HubPlace } from './sidebar.svelte';
  import { statuses } from '../settings/list.svelte';
  import { people, unlock } from './people';
  let { hub, first = [], rows, instead }: {
    hub: Hub;
    /** What stands before the rest of what is going on, like what is playing. */
    first?: NoteContent[];
    /** What is going on, when that is not simply everything there is, like while it loads. */
    rows?: NoteContent[];
    /** Stands in the place of what is going on, or of a page, while there is nothing in it. */
    instead?: Partial<Record<'rows' | 'activity', Snippet>>;
  } = $props();
  type Feed = NonNullable<Hub['feed']>;
  const feeds = $state<Partial<Record<Feed, Timeline>>>({}), ahead = $state<Partial<Record<Feed, number>>>({});
  const none = () => {};
  /** What the bell and the settings button bring, in the place of the rows. */
  const pages: Partial<Record<HubPlace, SidePage>> = {
    settings: { id: 'settings', title: 'Settings', content: set },
    activity: { id: 'activity', title: 'Activity', href: '#all-activity', content: yours },
  };
  /** What a line in the sidebar leads to. */
  const deeper = $derived<SidePage | undefined>(hub.friend ? { id: `friends/${hub.friend}`, title: hub.friends.of(hub.friend)?.name ?? '', href: `#profile-${hub.friend}`, content: one }
    : hub.place === 'friends' ? { id: 'friends', title: 'Friends', content: everyone }
    : hub.feed === 'backstage' ? { id: 'backstage/activity', title: 'Backstage activity', content: theirs }
    : hub.place === 'backstage' ? { id: 'backstage', title: 'Backstage', href: '#backstage', content: server }
    : hub.at.length ? { id: ['settings', ...hub.at].join('/'), title: titleOf(hub.at, hub.running.people), content: further } : undefined);
  /** Activity and Settings close with their own button, what is deeper has a way back. */
  const back = $derived(deeper && hub.out);
</script>

<svelte:window onkeydown={(event) => { if (event.key === 'Escape' && hub.open) hub.out(); }} />

{#snippet set()}<Mini settings={hub.settings} managed={hub.managed} onopen={(tab) => (hub.at = [tab])} />{/snippet}
<!-- One that leaves goes on showing what it was, so it goes by its own page. -->
{#snippet everyone()}<Everyone friends={hub.friends} />{/snippet}
{#snippet one(_: boolean, page: SidePage)}{@const friend = hub.friends.of(page.id.split('/')[1]!)}{#if friend}<One {friend} friends={hub.friends} going={hub.going} ongone={hub.out} />{/if}{/snippet}
{#snippet further(_: boolean, page: SidePage)}<Stack><Yours path={page.id.split('/').slice(1)} me={hub.me} mine={hub.mine} running={hub.running} settings={hub.settings} managed={hub.managed} onopen={(at) => (hub.at = at)} onback={hub.out} /></Stack>{/snippet}
{#snippet yours(here: boolean)}{#if instead}<Swap fit="high" id={instead.activity ? 'instead' : 'activity'} what={{ now: instead.activity }}>{#snippet children({ now }, counts)}{#if now}{@render now()}{:else}{@render line(here && counts)}{/if}{/snippet}</Swap>{:else}{@render line(here)}{/if}{/snippet}
{#snippet line(here: boolean)}<Timeline bind:this={feeds.activity} label="Activity" moments={hub.history.own} now={hub.history.now} bind:looked={hub.looked.activity} bind:ahead={ahead.activity} shown={here && hub.open} />{/snippet}
{#snippet server()}<Quick running={hub.running} news={hub.news.backstage} onactivity={() => (hub.at = ['activity'])} />{/snippet}
{#snippet theirs(here: boolean)}<Timeline bind:this={feeds.backstage} label="Backstage activity" moments={hub.history.backstage} now={hub.history.now} bind:looked={hub.looked.backstage} bind:ahead={ahead.backstage} shown={here && hub.open} />{/snippet}

<Side label="Your hub" open={hub.open} onclose={hub.close} covered={hub.who} page={hub.place && pages[hub.place]} {deeper} {back} footed={!!hub.feed && ahead[hub.feed] !== undefined}>
  {#snippet foot()}{@const more = hub.feed && ahead[hub.feed]}<Button icon="down" label={more ? `${more} new` : 'Now'} onclick={() => hub.feed && feeds[hub.feed]?.forward()} />{/snippet}
  {#snippet corner()}<Button bare icon="settings" label="Settings" pressed={hub.place === 'settings'} onclick={() => hub.go('settings')} />{/snippet}
  {#snippet header()}
    <Switcher {people} bind:value={hub.me} bind:open={hub.who} {unlock} bind:status={hub.status} {statuses} leave={hub.room}>
      <Cells>
        <Cell icon="friends" label="Manage profiles" opens onclick={none} />
        <Cell icon="logout" label="Log out" onclick={none} />
      </Cells>
    </Switcher>
  {/snippet}
  {#if instead?.rows}{@render instead.rows()}{:else}<Stack><Rows label="What’s going on" notes={rows ?? [...hub.pinned, ...first, ...hub.rows]} />{#if !rows && hub.settings.now.social}<Rows named label="Friends" notes={hub.friends.rows} />{/if}</Stack>{/if}
</Side>
<Asking />
