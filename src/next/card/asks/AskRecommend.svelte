<!-- Sends it to one friend, with a few words if there is something to say. They hear about it from Coast. -->
<script lang="ts">
  import { Cell, Cells, Field } from 'coastal';
  import { change } from '#lib/ui/client.js';
  import type { Made } from '../badges';
  import PickFriend from './PickFriend.svelte';
  let { id, name, onclose }: { id: string; name: string; kind: Made; onclose: () => void } = $props();
  let note = $state('');
</script>

<PickFriend title={`Send ${name}`} none="Add a friend to send this to." yes="Send" busy="Sending" onsend={(friend) => change('social/recommendations', { recipientId: friend, workId: id, note })} {onclose}>
  {#snippet more(sending)}<Cells material="fill" disabled={sending}><Cell icon="chat" label="What you say about it" long><Field kind="lines" bind:value={note} length={200} placeholder="Watch this one" /></Cell></Cells>{/snippet}
</PickFriend>
