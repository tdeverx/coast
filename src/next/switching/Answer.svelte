<!-- What is needed to go in as the one who is looked at: a PIN for whoever has one, a button for anyone else, and one splits into the other. -->
<script lang="ts">
  import { Button, Pin } from 'coastal';
  import type { Picking } from './picking.svelte';
  let { picking }: { picking: Picking } = $props();
  let pin = $state<Pin>();
  // A press asked for it, so it can be typed at once. Whoever only looks around keeps the keyboard where it is.
  $effect(() => { if (picking.asking && !picking.busy) void pin?.focus(); });
</script>

<Pin label={`PIN for ${picking.person?.name}`} asks={picking.locked(picking.front)} onfull={picking.check} bind:this={pin}>
  {#snippet button(connected, from)}<Button tinted icon="arrow" label="Continue" busy={picking.busy} {connected} {from} onclick={picking.go} />{/snippet}
</Pin>
