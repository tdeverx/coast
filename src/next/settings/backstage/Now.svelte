<!-- What goes on: who watches right now, what happened, and the way to the requests and the reports. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Badge, Cell, Cells, Stack } from 'coastal';
  import type { Hub } from '../../hub/hub.svelte';
  import { shownOf } from '../../titles';
  import type { Running } from './running.svelte';
  import { faceOf, wayOf, type Stream, type Watching } from './watching.svelte';
  let { hub, running, watching, may, onopen }: { hub: Hub; running: Running; watching: Watching; may: (address: string) => boolean; onopen: (address: string) => void } = $props();
  const { now } = $derived(watching), told = $derived(hub.told()), server = $derived(may('server/watched'));
  $effect(() => { if (!server) return; untrack(() => running.look(now)); const timer = setInterval(() => { if (!document.hidden) void now.load(true); }, 15_000); return () => clearInterval(timer); });
  const wanted = $derived(hub.going.total);
  let open: string | undefined = $state();
  const artOf = ({ card }: Stream) => ('artwork' in card || 'artworkUrl' in card ? shownOf(card as Parameters<typeof shownOf>[0], true).wide : undefined);
  /** The server still calls them jobs, which is what they are called in the classic pages. */
  const plain = (message: string) => message.replace(' in Jobs', '').replace('in the Server streams job schedule', 'for Server streams');
  const line = (one: Stream) => [faceOf(one).name, one.device ?? one.client].filter(Boolean).join(', ');
</script>

<Stack>
  {#if server}<Cells title="Watching now">
    {#each now.all as one (one.id)}<Cell icon={one.mediaType === 'Book' ? 'book' : 'play'} art={artOf(one)} label={[one.title, one.episode].filter(Boolean).join(' ')} line={line(one)} bind:open={() => open === one.id, (on) => (open = on ? one.id : undefined)}>{#snippet details()}
      <Cell icon="user" label="Who" value={faceOf(one).name} />
      <Cell icon="tv" label="On" value={wayOf(one)} />
      <Cell icon={one.paused ? 'pause' : 'play'} label={one.paused ? 'Paused' : 'Plays'} value={one.progress === null ? undefined : `${Math.round(one.progress * 100)}% in`} />
      <Cell icon="broadcast" label="How" value={one.method ?? undefined} />
      {#if one.sharing}<Cell icon="link" label={`Shared by ${one.sharing.creator}`} value={`${one.sharing.estimated ? 'About ' : ''}${one.sharing.viewers} watching`} />{/if}
    {/snippet}</Cell>
    {:else}{#if now.stage === 'failed'}<Cell icon="retry" label="Try again" line="Coast did not answer" onclick={() => void now.load()} />{:else}<Cell icon="moon" label={now.stage === 'loading' ? 'Looking' : 'Nobody'} busy={now.stage === 'loading'} />{/if}{/each}
    {#each now.issues as one, i (i)}<Cell icon="warning" tone="warning" label={one.server} line={plain(one.message)} long opens={may('automations')} onclick={may('automations') ? () => onopen('automations/streams') : undefined} />{/each}
  </Cells>{/if}
  <Cells label="What goes on">
    {#if server}<Cell icon="history" label="Watched lately" opens onclick={() => onopen('server/watched')} />{/if}
    <Cell icon="bell" label="Activity" opens onclick={() => onopen('activity')}>{#if told?.news.backstage}<Badge count={told.news.backstage} />{/if}</Cell>
    {#if hub.may().requests && may('requests')}<Cell icon="ticket" label="Requests" value={wanted ? `${wanted} waiting` : undefined} opens onclick={() => hub.ask('people')} />{/if}
    {#if hub.may().looks}<Cell icon="flag" label="Reports" value={hub.reports.total ? `${hub.reports.total} waiting` : undefined} opens onclick={() => hub.report('waits')} />{/if}
  </Cells>
</Stack>
