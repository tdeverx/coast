<!-- What the server is connected to, where facts and pictures come from, and who hears its news. -->
<script lang="ts">
  import { Cell, Cells, Stack } from 'coastal';
  import Lines from '../Lines.svelte';
  import { connected } from '../services';
  import type { Connections } from './connections.svelte';
  import type { Server } from './installation.svelte';
  import { formatOf, stateOf } from './webhooks';
  import type { Webhooks } from './webhooks.svelte';
  let { connections, webhooks, settings, onopen }: { connections: Connections; webhooks: Webhooks; settings: Server; onopen: (id: string) => void } = $props();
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
  <Cells title="Webhooks">
    {#if webhooks.stage === 'failed'}<Cell icon="refresh" label="Try again" onclick={() => void webhooks.load()} />
    {:else}
      {#each webhooks.all as one (one.id)}<Cell icon={formatOf(one.format).icon} label={one.name} line={one.host} value={stateOf(one)} opens onclick={() => onopen(`webhook-${one.id}`)} />{/each}
      <Cell icon="plus" label="Add a webhook" line="News of your server, sent to Discord and more" busy={webhooks.stage === 'loading'} opens onclick={() => onopen('webhook')} />
    {/if}
  </Cells>
</Stack>
