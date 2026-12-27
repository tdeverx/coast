<!-- What is needed to go in as the one who is looked at: a press, and the button splits into the PIN for whoever has one. -->
<script lang="ts">
  import { Pin, Swap } from '../../coastal';
  import type { Picking } from './picking.svelte';
  let { picking, only = false }: {
    picking: Picking;
    /** The PIN and nothing else, where a press on a face goes in by itself. */
    only?: boolean;
  } = $props();
  let pin = $state<Pin>();
  // A press asked for it, so it can be typed at once. Whoever only looks around keeps the keyboard where it is.
  $effect(() => { if (picking.asking && !picking.wrong) pin?.focus(); });
</script>

{#if only}<Swap fit id={picking.asking ? picking.front : undefined} what={picking.asking ? picking.person : undefined}>{#snippet children({ name })}<Pin label={`PIN for ${name}`} onfull={picking.check} bind:this={pin} />{/snippet}</Swap>
{:else}<Pin label={`PIN for ${picking.person.name}`} button={{ label: 'Continue', icon: picking.locked(picking.front) ? 'key' : 'arrow', onclick: () => picking.pick(picking.front) }} asks={picking.asking} onfull={picking.check} bind:this={pin} />{/if}
