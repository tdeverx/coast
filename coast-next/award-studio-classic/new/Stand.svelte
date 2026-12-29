<!--
  Concept piece, not in the kit: the lab's own stage, untouched, over all of the room it is given.
  Beside an open side it is as wide as what is left, so the camera steps back as in the lab. It takes that size at once and then only moves along, since what three.js draws is gone for a moment at every new size.
-->
<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import AwardStage from '../../../src/routes/(classic)/ui-preview/awards/AwardStage.svelte';
  let { small, open, maps = $bindable(), processing = $bindable(), ...rest }: ComponentProps<typeof AwardStage> & { /** Above its options, in a part of the screen. */ small: boolean; /** The side stands beside it. */ open: boolean } = $props();
  let stage = $state<ReturnType<typeof AwardStage>>();
  export const reset = () => stage?.reset();
  export const flip = () => stage?.flip();
</script>

<div class:small class:open data-lg-ignore><AwardStage bind:this={stage} {...rest} bind:maps bind:processing /></div>

<style>
  div { position: absolute; inset: 0; translate: calc(var(--beside, 0) * var(--width-side) / -2); }
  .open { right: var(--width-side); translate: calc((1 - var(--beside, 0)) * var(--width-side) / 2); }
  .small { translate: none; }
</style>
