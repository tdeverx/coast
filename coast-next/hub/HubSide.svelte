<!-- The hub itself: who you are and switching, what is going on, and Activity and Settings in its place. Goes in the hub layer. -->
<script lang="ts">
  import { Button, Cell, Cells, Rows, Side, Switcher, Timeline, type NoteContent, type SidePage } from '../../coastal';
  import Mini from '../settings/Mini.svelte';
  import type { Hub, HubPlace } from './sidebar.svelte';
  import { people, statuses, unlock } from './people';
  let { hub, first = [] }: {
    hub: Hub;
    /** What stands before everything else that is going on, like what is playing. */
    first?: NoteContent[];
  } = $props();
  let feed: Timeline | undefined = $state(), ahead: number | undefined = $state();
  const none = () => {};
  const pages: Record<HubPlace, SidePage> = {
    settings: { id: 'settings', title: 'Settings', href: '#all-settings', content: set },
    activity: { id: 'activity', title: 'Activity', href: '#all-activity', content: told },
  };
</script>

{#snippet set()}<Mini settings={hub.settings} managed={hub.managed} />{/snippet}
{#snippet told(here: boolean)}<Timeline bind:this={feed} label="Activity" moments={hub.history.moments} now={hub.history.now} bind:looked={hub.looked} bind:ahead shown={here && hub.open} />{/snippet}

<Side label="Your hub" open={hub.open} onclose={hub.close} covered={hub.who} page={hub.place && pages[hub.place]} footed={hub.place === 'activity' && ahead !== undefined}>
  {#snippet foot()}<Button icon="down" label={ahead ? `${ahead} new` : 'Now'} onclick={() => feed?.forward()} />{/snippet}
  {#snippet header()}
    <Switcher {people} bind:value={hub.me} bind:open={hub.who} {unlock} bind:status={hub.status} statuses={hub.me === 'backstage' ? undefined : statuses} leave={hub.room}>
      <Cells>
        <Cell icon="friends" label="Manage profiles" opens onclick={none} />
        <Cell icon="logout" label="Log out" onclick={none} />
      </Cells>
    </Switcher>
  {/snippet}
  <Rows label="What’s going on" notes={[...first, ...hub.rows]} />
</Side>
