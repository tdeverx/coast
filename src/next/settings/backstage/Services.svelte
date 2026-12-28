<!-- What the server is connected to, and where facts and pictures come from. -->
<script lang="ts">
  import { Cell, Cells, Stack } from 'coastal';
  import Lines from '../Lines.svelte';
  import { connected } from '../services';
  import type { Connections } from './connections.svelte';
  import type { Server } from './installation.svelte';
  let { connections, settings, onopen }: { connections: Connections; settings: Server; onopen: (id: string) => void } = $props();
  const states = { on: 'Connected', off: 'Paused' };
</script>

<Cells title="Connected to">
  {#each connected as service (service.id)}
    {@const there = connections.of(service)}
    {#each there as one (one.id)}<Cell icon={service.icon} label={service.name} line={one.name === service.name ? service.for : one.name} value={one.enabled ? states.on : states.off} opens onclick={() => onopen(one.id)} />
    {:else}{#if connections.may(service)}<Cell icon={service.icon} label={service.name} line={service.for} opens onclick={() => onopen(service.id)} />{/if}{/each}
    <!-- There can be more than one server of these. -->
    {#if there.length && service.asks.some(({ id }) => id === 'address')}<Cell icon="plus" label={`Another ${service.name}`} opens onclick={() => onopen(service.id)} />{/if}
  {/each}
</Cells>
<Stack>
  <Lines of="facts" {settings}>{#if settings.config?.system.worlds}<Cell icon="checklist" label="Which worlds" line="A switch for each" opens onclick={() => onopen('worlds')} />{/if}</Lines>
  <Lines of="reach" {settings} />
</Stack>
