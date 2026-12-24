<!--
  Lets what is in it run out towards one edge, on the same curve as the blur. For a picture that ends in the middle of the screen.
  One inside the other runs out towards two edges.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { fade, type Edge } from './materials';
  let { edge, late = false, children }: {
    /** Where nothing is left of it. */
    edge: 'top' | 'right' | 'bottom' | 'left';
    /** All of it is there up to the last stretch, as long as a blur reaches. For what moves out of sight there. */
    late?: boolean;
    children: Snippet;
  } = $props();
  const back: Record<Edge, Edge> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
</script>

<div class:late data-edge={edge} style:mask-image={fade(back[edge], 'var(--canvas)') + (late ? ', linear-gradient(var(--canvas), var(--canvas))' : '')}>{@render children()}</div>

<style>
  div { position: absolute; inset: 0; pointer-events: none; }
  .late { mask-repeat: no-repeat; }
  .late:is([data-edge='top'], [data-edge='bottom']) { mask-size: 100% var(--reach-blur), 100% calc(100% - var(--reach-blur)); }
  .late:is([data-edge='left'], [data-edge='right']) { mask-size: var(--reach-blur) 100%, calc(100% - var(--reach-blur)) 100%; }
  .late[data-edge='top'] { mask-position: top, bottom; }
  .late[data-edge='bottom'] { mask-position: bottom, top; }
  .late[data-edge='left'] { mask-position: left, right; }
  .late[data-edge='right'] { mask-position: right, left; }
</style>
