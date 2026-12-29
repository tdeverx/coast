<!-- Asks something of one of your friends: who it is, and what goes along with it. -->
<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import { Button, Cell, Cells, Dialog, Empty, Stack, Swap } from 'coastal';
  import { createOperation } from '#lib/ui/operation.svelte.js';
  import { Friends } from './friends.svelte';
  let { title, message, none, yes, busy, more, onsend, onclose }: {
    title: string;
    message?: string;
    /** Said to whoever has no friends yet. */
    none: string;
    /** What the button says, and what it says while it does so. */
    yes: string; busy: string;
    /** What goes along, under the friends. Hears whether it is being sent. */
    more?: Snippet<[sending: boolean]>;
    /** Sends it to that friend. It closes once that worked. */
    onsend: (friend: string) => Promise<unknown>;
    onclose: () => void;
  } = $props();
  const friends = new Friends(), sending = createOperation();
  let open = $state(true), friend = $state('');
  onMount(() => { void friends.next(); return friends.stop; });
  const send = async () => { if (friend && await sending.run(() => onsend(friend))) open = false; };
  // What is there stays while more of them come, or when that did not work.
  const shows = $derived(friends.all.length ? 'friends' : friends.failed ? 'failed' : friends.ready ? 'none' : 'busy');
  const wrong = $derived(sending.error || friends.failed || undefined);
</script>

<Dialog bind:open busy={sending.busy} {title} {message} {onclose}>
  <Swap id={shows} what={shows}>
    {#snippet children(shows)}
      {#if shows === 'busy'}<Cells material="fill" label="Friends"><Cell icon="friends" label="Loading your friends" busy /></Cells>
      {:else if shows === 'failed'}<Empty icon="friends" title="Your friends didn’t load" line={friends.failed}><Button icon="retry" label="Try again" onclick={() => void friends.next()} /></Empty>
      {:else if shows === 'none'}<Empty icon="friends" title="No friends yet" line={none} />
      {:else}
        <Stack>
          <Cells material="fill" label="Friends" disabled={sending.busy} state={wrong ? 'wrong' : undefined} message={wrong}>
            {#each friends.all as one (one.id)}<Cell art={one.art} icon={one.art ? undefined : 'user'} label={one.name} pressed={friend === one.id} onclick={() => (friend = one.id)} />{/each}
            {#if friends.more}<Cell icon="more" label="More friends" busy={friends.busy} onclick={() => void friends.next()} />{/if}
          </Cells>
          {@render more?.(sending.busy)}
        </Stack>
      {/if}
    {/snippet}
  </Swap>
  {#snippet actions()}<Button label="Cancel" disabled={sending.busy} onclick={() => (open = false)} /><Button tinted label={yes} disabled={!friend} busy={sending.busy} whenBusy={{ label: busy }} onclick={() => void send()} />{/snippet}
</Dialog>
