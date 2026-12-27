<!-- What is needed to go in as the one who is looked at: a PIN for whoever has one, a button for anyone else, and one splits into the other. -->
<script lang="ts">
  import { Button, Pin } from 'coastal';
  import type { Picking } from './picking.svelte';
  let { picking }: { picking: Picking } = $props();
  let pin = $state<Pin>();
  // A press asked for it, so it can be typed at once. Whoever only looks around keeps the keyboard where it is.
  $effect(() => { if (picking.asking && !picking.busy) void pin?.focus(); });
  /** A digit is always meant for the PIN, so it lands there from the faces too. */
  const typed = (event: KeyboardEvent) => {
    if (!/^\d$/.test(event.key) || event.metaKey || event.ctrlKey || event.altKey || picking.busy || !picking.locked(picking.front)) return;
    if (!(event.target as Element).closest?.('input, textarea, [contenteditable]')) void pin?.focus();
  };
</script>

<svelte:window onkeydown={typed} />

<Pin label={`PIN for ${picking.person?.name}`} asks={picking.locked(picking.front)} onfull={picking.check} bind:this={pin}>
  {#snippet button(connected, from)}<Button tinted icon="arrow" label="Continue" busy={picking.busy} {connected} {from} onclick={picking.go} />{/snippet}
</Pin>
