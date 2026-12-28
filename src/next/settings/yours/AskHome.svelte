<!-- Asks one of your friends into your home. They say yes or no in their own Coast. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Button, Cell, Cells, Dialog, Empty, Swap } from 'coastal';
  import { createOperation } from '#lib/ui/operation.svelte.js';
  import { Friends } from '../../card/asks/friends.svelte';
  import { homes } from './homes.svelte';
  let { onclose }: { onclose: () => void } = $props();
  const friends = new Friends(), sending = createOperation();
  let open = $state(true), friend = $state('');
  onMount(() => { void friends.next(); return friends.stop; });
  const send = async () => { if (friend && await sending.run(() => homes.ask(friend))) open = false; };
  // What is there stays while more of them come, or when that did not work.
  const shows = $derived(friends.all.length ? 'friends' : friends.failed ? 'failed' : friends.ready ? 'none' : 'busy');
  const wrong = $derived(sending.error || friends.failed || undefined);
</script>

<Dialog bind:open busy={sending.busy} title="Ask a friend to join" message="They get a week to say yes or no, and keep their own account." {onclose}>
  <Swap id={shows} what={shows}>
    {#snippet children(shows)}
      {#if shows === 'busy'}<Cells material="fill" label="Friends"><Cell icon="friends" label="Loading your friends" busy /></Cells>
      {:else if shows === 'failed'}<Empty icon="friends" title="Your friends didn’t load" line={friends.failed}><Button icon="retry" label="Try again" onclick={() => void friends.next()} /></Empty>
      {:else if shows === 'none'}<Empty icon="friends" title="No friends yet" line="Add them as a friend first." />
      {:else}
        <Cells material="fill" label="Friends" disabled={sending.busy} state={wrong ? 'wrong' : undefined} message={wrong}>
          {#each friends.all as one (one.id)}<Cell art={one.art} icon={one.art ? undefined : 'user'} label={one.name} pressed={friend === one.id} onclick={() => (friend = one.id)} />{/each}
          {#if friends.more}<Cell icon="more" label="More friends" busy={friends.busy} onclick={() => void friends.next()} />{/if}
        </Cells>
      {/if}
    {/snippet}
  </Swap>
  {#snippet actions()}<Button label="Cancel" disabled={sending.busy} onclick={() => (open = false)} /><Button tinted label="Ask" disabled={!friend} busy={sending.busy} whenBusy={{ label: 'Asking' }} onclick={() => void send()} />{/snippet}
</Dialog>
