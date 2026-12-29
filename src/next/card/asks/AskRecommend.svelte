<!-- Sends it to one friend, with a few words if there is something to say. They hear about it from Coast. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Button, Cell, Cells, Dialog, Empty, Field, Stack, Swap } from 'coastal';
  import { change } from '#lib/ui/client.js';
  import { createOperation } from '#lib/ui/operation.svelte.js';
  import type { Made } from '../badges';
  import { Friends } from './friends.svelte';
  let { id, name, onclose }: { id: string; name: string; kind: Made; onclose: () => void } = $props();
  const friends = new Friends(), sending = createOperation();
  let open = $state(true), friend = $state(''), note = $state('');
  onMount(() => { void friends.next(); return friends.stop; });
  const send = async () => { if (friend && await sending.run(() => change('social/recommendations', { recipientId: friend, workId: id, note }))) open = false; };
  // What is there stays while more of them come, or when that did not work.
  const shows = $derived(friends.all.length ? 'friends' : friends.failed ? 'failed' : friends.ready ? 'none' : 'busy');
  const wrong = $derived(sending.error || friends.failed || undefined);
</script>

<Dialog bind:open busy={sending.busy} title={`Send ${name}`} {onclose}>
  <Swap id={shows} what={shows}>
    {#snippet children(shows)}
      {#if shows === 'busy'}<Cells material="fill" label="Friends"><Cell icon="friends" label="Loading your friends" busy /></Cells>
      {:else if shows === 'failed'}<Empty icon="friends" title="Your friends didn’t load" line={friends.failed}><Button icon="retry" label="Try again" onclick={() => void friends.next()} /></Empty>
      {:else if shows === 'none'}<Empty icon="friends" title="No friends yet" line="Add a friend to send this to." />
      {:else}
        <Stack>
        <Cells material="fill" label="Friends" disabled={sending.busy} state={wrong ? 'wrong' : undefined} message={wrong}>
          {#each friends.all as one (one.id)}<Cell art={one.art} icon={one.art ? undefined : 'user'} label={one.name} pressed={friend === one.id} onclick={() => (friend = one.id)} />{/each}
          {#if friends.more}<Cell icon="more" label="More friends" busy={friends.busy} onclick={() => void friends.next()} />{/if}
        </Cells>
        <Cells material="fill" disabled={sending.busy}><Cell icon="chat" label="What you say about it"><Field kind="lines" bind:value={note} length={200} placeholder="Watch this one" /></Cell></Cells>
        </Stack>
      {/if}
    {/snippet}
  </Swap>
  {#snippet actions()}<Button label="Cancel" disabled={sending.busy} onclick={() => (open = false)} /><Button tinted label="Send" disabled={!friend} busy={sending.busy} whenBusy={{ label: 'Sending' }} onclick={() => void send()} />{/snippet}
</Dialog>
