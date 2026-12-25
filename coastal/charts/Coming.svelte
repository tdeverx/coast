<!--
  What someone asked for, and how far it has come. What is here is its whole picture. What is on its way is clear as far as it has
  arrived, and the rest of it waits under the light that passes through everything that is still coming.
-->
<script lang="ts">
  import Shimmer from '../effects/Shimmer.svelte';
  import Shade from '../materials/Shade.svelte';
  import type { Asked } from './data';
  import Shot from './Shot.svelte';
  let { things, on, onpress }: {
    /** What is here first. Four fill it. */
    things: Asked[];
    /** The one that is chosen, counted from 0. */
    on?: number;
    /** One was pressed. */
    onpress?: (at: number) => void;
  } = $props();
  const state = ({ here }: Asked) => (here >= 1 ? 'here' : here > 0 ? `${Math.round(here * 100)}% here` : 'asked for');
</script>

<span class="coming">{#each things as thing, i (thing.id)}
  <span class="one"><Shot art={thing.art} on={on === i} pressed={on === i} label={`${thing.name}, ${state(thing)}`} onclick={() => onpress?.(i)}>
    {#if thing.here < 1}<span class="waits" style:--left={(1 - thing.here).toFixed(2)}><Shade /><Shimmer on><span class="shape"></span></Shimmer></span>{/if}
  </Shot></span>
{/each}</span>

<style>
  .coming { position: absolute; inset: 0; display: flex; gap: var(--space-nest); }
  .one { display: block; flex: 1; min-width: 0; }
  /* From the top down to where it has got to: it fills from the foot. */
  .waits { --left: 1; position: absolute; inset: 0 0 auto; height: calc(var(--left) * 100%); display: grid; }
  .waits > :global(.shimmer) { width: 100%; height: 100%; }
  .shape { display: block; height: 100%; background: var(--fill-quiet); }
</style>
