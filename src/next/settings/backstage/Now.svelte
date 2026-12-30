<!-- What goes on: who watches right now, what Coast does by itself, what happened, and the way to the requests and the reports. -->
<script lang="ts">
  import { Badge, Cell, Cells, Stack } from 'coastal';
  import type { Hub } from '../../hub/hub.svelte';
  import type { Running } from './running.svelte';
  import Watches from './Watches.svelte';
  import Works from './Works.svelte';
  let { hub, running, may, still, held, onopen }: { hub: Hub; running: Running; may: (address: string) => boolean; /** What the server does is only to look at. */ still: boolean; /** How many requests are on hold. */ held?: string; onopen: (address: string) => void } = $props();
  const told = $derived(hub.told()), server = $derived(may('server/watched'));
  const wanted = $derived(hub.going.total);
</script>

<Stack>
  {#if server}<Watches {running} {may} {still} {onopen} />{/if}
  {#if may('automations')}<Works {running} {onopen} />{/if}
  <Cells label="What goes on">
    {#if server}<Cell icon="history" label="Watched lately" opens onclick={() => onopen('server/watched')} />{/if}
    <Cell icon="bell" label="Activity" opens onclick={() => onopen('activity')}>{#if told?.news.backstage}<Badge count={told.news.backstage} />{/if}</Cell>
    {#if hub.may().requests && may('requests')}<Cell icon="ticket" label="Requests" value={wanted ? `${wanted} waiting` : undefined} opens onclick={() => hub.ask('people')} />{/if}
    {#if may('automations/waiting')}<Cell icon="hourglass" label="Requests on hold" value={held} opens onclick={() => onopen('automations/waiting')} />{/if}
    {#if may('server/jobs')}<Cell icon="layers" label="Jobs" opens onclick={() => onopen('server/jobs')} />{/if}
    {#if hub.may().looks}<Cell icon="flag" label="Reports" value={hub.reports.total ? `${hub.reports.total} waiting` : undefined} opens onclick={() => hub.report('waits')} />{/if}
  </Cells>
</Stack>
