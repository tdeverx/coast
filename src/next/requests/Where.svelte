<!-- Where a request goes and in which quality, whether the seasons after it ask for themselves, whether it may go once it is watched, whether it goes to Later too, and how many are left. Only what there is to choose. -->
<script lang="ts">
  import { Cell, Cells, Picker, Switch } from 'coastal';
  import type { FollowMode } from '#lib/media/request-pages.js';
  import type { RequestDestination } from '#lib/media/requests.js';
  import { followed, serversFor } from './words';
  let { servers, server = $bindable(), sharp = $bindable(), fixed = false, follows, leaves, later, left, message, onchange }: {
    servers: RequestDestination[]; server: string; sharp: boolean;
    /** It was sent, so it stays on its server. */
    fixed?: boolean;
    /** How the seasons after it ask for themselves, one way at a time. Without it that isn't asked. */
    follows?: { mode?: FollowMode; put: (mode?: FollowMode) => void };
    /** Whether admins hear of it once it is watched, to remove it. Without it that isn't asked. */
    leaves?: { on: boolean; put: (on: boolean) => void };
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

{#if several || sharper || follows || leaves || later || left !== undefined || message}<Cells state={message ? 'wrong' : undefined} {message}>
  {#if follows}
    <Cell icon="refresh" label={followed.auto.title} line={followed.auto.line} long><Switch bind:on={() => follows.mode === 'auto', (on) => follows.put(on ? 'auto' : undefined)} /></Cell>
    <Cell icon="calendar" label="New seasons" line={followed.new.line} long><Switch bind:on={() => follows.mode === 'new', (on) => follows.put(on ? 'new' : undefined)} /></Cell>
  {/if}
  {#if leaves}<Cell icon="trash" label="Automatic removal" line="Tells an admin once it’s watched" long><Switch bind:on={() => leaves.on, leaves.put} /></Cell>{/if}
  {#if several}<Picker icon="server" label="Server" bind:value={server} options={all.map(({ id, name }) => ({ value: id, label: name }))} {onchange} />{/if}
  {#if sharper}<Cell icon="hd" label="In 4K"><Switch bind:on={sharp} {onchange} /></Cell>{/if}
  {#if later}<Cell icon="bookmark" label="Add to Later"><Switch bind:on={() => later.on, later.put} /></Cell>{/if}
  {#if left !== undefined}<Cell icon="ticket" label="Requests left" value={String(left)} />{/if}
</Cells>{/if}
