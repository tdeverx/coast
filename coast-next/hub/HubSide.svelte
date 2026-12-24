<!-- The hub itself: who you are and switching, what is going on, and Activity and Settings in its place. Goes in the hub layer. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Button, Cell, Cells, Rows, Side, Stack, Swap, Switcher, Timeline, type NoteContent, type SidePage } from '../../coastal';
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
    /** What stands before everything else that is going on, like what is playing. */
    first?: NoteContent[];
    /** What is going on, when that is not simply everything there is, like while it loads. */
    rows?: NoteContent[];
    /** Stands in the place of what is going on, or of a page, while there is nothing in it. */
    instead?: Partial<Record<'rows' | 'activity' | 'backstage', Snippet>>;
  } = $props();
  const feeds = $state<Partial<Record<HubPlace, Timeline>>>({}), ahead = $state<Partial<Record<HubPlace, number>>>({});
  const none = () => {};
  const pages: Record<HubPlace, SidePage> = $derived({
    settings: hub.at.length ? { id: ['settings', ...hub.at].join('/'), title: titleOf(hub.at, hub.running.people), content: deeper }
      : hub.me === 'backstage' ? { id: 'server', title: 'Settings', href: '#backstage', content: quick } : { id: 'settings', title: 'Settings', content: set },
    activity: { id: 'activity', title: 'Activity', href: '#all-activity', content: yours },
    backstage: { id: 'backstage', title: 'Activity', href: '#all-backstage', content: server },
  });
  /** The way out of a page in the settings stands where the way to now does. */
  const back = $derived(hub.place === 'settings');
</script>

<svelte:window onkeydown={(event) => { if (event.key === 'Escape' && hub.open) hub.out(); }} />

{#snippet set()}<Mini settings={hub.settings} managed={hub.managed} admin={hub.admin} onopen={(tab) => (hub.at = [tab])} />{/snippet}
{#snippet quick()}<Quick running={hub.running} />{/snippet}
<!-- One that leaves goes on showing what it was, so it goes by its own page. -->
{#snippet deeper(_: boolean, page: SidePage)}<Stack><Yours path={page.id.split('/').slice(1)} me={hub.me} mine={hub.mine} running={hub.running} settings={hub.settings} managed={hub.managed} onopen={(at) => (hub.at = at)} onback={hub.out} /></Stack>{/snippet}
{#snippet yours(here: boolean)}{#if instead}<Swap fit="high" id={instead.activity ? 'instead' : 'activity'} what={{ now: instead.activity }}>{#snippet children({ now }, counts)}{#if now}{@render now()}{:else}{@render line(here && counts)}{/if}{/snippet}</Swap>{:else}{@render line(here)}{/if}{/snippet}
{#snippet line(here: boolean)}<Timeline bind:this={feeds.activity} label="Activity" moments={hub.history.own} now={hub.history.now} bind:looked={hub.looked.activity} bind:ahead={ahead.activity} shown={here && hub.open} />{/snippet}
{#snippet server(here: boolean)}<Timeline bind:this={feeds.backstage} label="Backstage activity" moments={hub.history.backstage} now={hub.history.now} bind:looked={hub.looked.backstage} bind:ahead={ahead.backstage} shown={here && hub.open} />{/snippet}

<Side label="Your hub" open={hub.open} onclose={hub.close} covered={hub.who} page={hub.place && pages[hub.place]} footed={back ? !!hub.at.length : !!hub.place && ahead[hub.place] !== undefined}>
  {#snippet foot()}{@const more = hub.place && ahead[hub.place]}<Button icon={back ? 'left' : 'down'} label={back ? (hub.at.length > 1 ? titleOf(hub.at.slice(0, -1), hub.running.people) : 'Settings') : more ? `${more} new` : 'Now'} onclick={() => (back ? hub.out() : hub.place && feeds[hub.place]?.forward())} />{/snippet}
  {#snippet corner()}<Button bare icon="settings" label="Settings" pressed={hub.place === 'settings'} onclick={() => hub.go('settings')} />{/snippet}
  {#snippet header()}
    <Switcher {people} bind:value={hub.me} bind:open={hub.who} {unlock} bind:status={hub.status} statuses={hub.me === 'backstage' ? undefined : statuses} leave={hub.room}>
      <Cells>
        <Cell icon="friends" label="Manage profiles" opens onclick={none} />
        <Cell icon="logout" label="Log out" onclick={none} />
      </Cells>
    </Switcher>
  {/snippet}
  {#if instead?.rows}{@render instead.rows()}{:else}<Rows label="What’s going on" notes={rows ?? [...first, ...hub.rows]} />{/if}
</Side>
<Asking />
