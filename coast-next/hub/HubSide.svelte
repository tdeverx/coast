<!-- The hub itself: who you are and switching, what is going on, and Activity and Settings in its place. Goes in the hub layer. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Button, Cell, Cells, Rows, Side, Swap, Switcher, Timeline, type NoteContent, type SidePage } from '../../coastal';
  import Mini from '../settings/Mini.svelte';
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
  const pages: Record<HubPlace, SidePage> = {
    settings: { id: 'settings', title: 'Settings', href: '#all-settings', content: set },
    activity: { id: 'activity', title: 'Activity', href: '#all-activity', content: yours },
    backstage: { id: 'backstage', title: 'Activity', href: '#all-backstage', content: server },
  };
</script>

<svelte:window onkeydown={(event) => { if (event.key === 'Escape' && hub.open) { event.preventDefault(); hub.out(); } }} />

{#snippet set()}<Mini settings={hub.settings} managed={hub.managed} />{/snippet}
{#snippet yours(here: boolean)}{#if instead}<Swap fit="high" id={instead.activity ? 'instead' : 'activity'} what={{ now: instead.activity }}>{#snippet children({ now }, counts)}{#if now}{@render now()}{:else}{@render line(here && counts)}{/if}{/snippet}</Swap>{:else}{@render line(here)}{/if}{/snippet}
{#snippet line(here: boolean)}<Timeline bind:this={feeds.activity} label="Activity" moments={hub.history.own} now={hub.history.now} bind:looked={hub.looked.activity} bind:ahead={ahead.activity} shown={here && hub.open} />{/snippet}
{#snippet server(here: boolean)}<Timeline bind:this={feeds.backstage} label="Backstage activity" moments={hub.history.backstage} now={hub.history.now} bind:looked={hub.looked.backstage} bind:ahead={ahead.backstage} shown={here && hub.open} />{/snippet}

<Side label="Your hub" open={hub.open} onclose={hub.close} covered={hub.who} page={hub.place && pages[hub.place]} footed={!!hub.place && ahead[hub.place] !== undefined}>
  {#snippet foot()}{@const more = hub.place && ahead[hub.place]}<Button icon="down" label={more ? `${more} new` : 'Now'} onclick={() => hub.place && feeds[hub.place]?.forward()} />{/snippet}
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
