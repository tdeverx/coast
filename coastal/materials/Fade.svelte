<!--
  Lets what is in it run out towards one edge, on the same curve as the blur. For a picture that ends in the middle of the screen.
  One inside the other runs out towards two edges.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { fade, type Edge } from './materials';
  let { edge, children }: {
    /** Where nothing is left of it. */
    edge: 'top' | 'right' | 'bottom' | 'left';
    children: Snippet;
  } = $props();
  const back: Record<Edge, Edge> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
</script>

<div style:mask-image={fade(back[edge], 'var(--canvas)')}>{@render children()}</div>

<style>
  div { position: absolute; inset: 0; pointer-events: none; }
</style>
