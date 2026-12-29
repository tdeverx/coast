<!-- Where a request goes and in which quality, whether it goes to Later too, and how many are left. Only what there is to choose. -->
<script lang="ts">
  import { Cell, Cells, Picker, Switch } from 'coastal';
  import type { RequestDestination } from '#lib/media/requests.js';
  import { serversFor } from './words';
  let { servers, server = $bindable(), sharp = $bindable(), fixed = false, later, left, message, onchange }: {
    servers: RequestDestination[]; server: string; sharp: boolean;
    /** It was sent, so it stays on its server. */
    fixed?: boolean;
    /** Whether it goes to Later too. Without it that isn't asked. */
    later?: { on: boolean; put: (on: boolean) => void };
    left?: number;
    /** What stands in the way. */
    message?: string;
    onchange?: () => void;
  } = $props();
  const all = $derived(serversFor(servers, false)), on = $derived(all.find(({ id }) => id === server));
  const several = $derived(!fixed && all.length > 1), sharper = $derived(!!on?.variants.fourK && !!on.variants.standard);
</script>

{#if several || sharper || later || left !== undefined || message}<Cells state={message ? 'wrong' : undefined} {message}>
  {#if several}<Picker icon="server" label="Server" bind:value={server} options={all.map(({ id, name }) => ({ value: id, label: name }))} {onchange} />{/if}
  {#if sharper}<Cell icon="hd" label="In 4K"><Switch bind:on={sharp} {onchange} /></Cell>{/if}
  {#if later}<Cell icon="bookmark" label="Add to Later"><Switch bind:on={() => later.on, later.put} /></Cell>{/if}
  {#if left !== undefined}<Cell icon="ticket" label="Requests left" value={String(left)} />{/if}
</Cells>{/if}
