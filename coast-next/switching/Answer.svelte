<!-- What is needed to go in as the one who is looked at: nothing but a press, or a PIN. -->
<script lang="ts">
  import { Button, Pin, Swap } from '../../coastal';
  import type { Picking } from './picking.svelte';
  let { picking, only = false }: {
    picking: Picking;
    /** The PIN and nothing else, where a press on a face goes in by itself. */
    only?: boolean;
  } = $props();
  const locked = $derived(only ? picking.asking : picking.locked(picking.front));
  let pin = $state<Pin>();
  // A press asked for it, so it can be typed at once. Whoever only looks around keeps the keyboard where it is.
  $effect(() => { if (picking.asking && !picking.wrong) pin?.focus(); });
</script>

<Swap fit id={locked ? `pin ${picking.front}` : 'go'} what={locked ? picking.person : only ? undefined : 'go'}>{#snippet children(what)}{#if typeof what === 'object'}<Pin label={`PIN for ${what.name}`} onfull={picking.check} bind:this={pin} />{:else}<Button size="large" tinted icon="arrow" label="Continue" onclick={() => picking.pick(picking.front)} />{/if}{/snippet}</Swap>
