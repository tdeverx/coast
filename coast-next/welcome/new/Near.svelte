<!-- Concept piece, not in the kit: a part of a long sidebar that is only made once it is about to be seen, so the glass of what is further down costs nothing. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { nearScreen } from '../../../coastal/materials/near';
  import Arrives from './Arrives.svelte';
  let { now = false, children }: { /** Made at once, as something is on its way there. */ now?: boolean; children: Snippet } = $props();
  let near = $state(false);
</script>

{#if near || now}<Arrives>{@render children()}</Arrives>{:else}<div class="room" {@attach (node) => nearScreen(node, (is) => { if (is) near = true; })}></div>{/if}

<style>
  /* About as high as what will stand there. */
  .room { height: var(--height-rows); }
</style>
