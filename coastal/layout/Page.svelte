<!--
  The scrolling page: an optional hero that runs to every edge, then sections.
  It owns the edges, the space between sections and the room the bar and the player need.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Edge from './Edge.svelte';
  let { hero, children }: { hero?: Snippet; children: Snippet } = $props();
</script>

<main class:hero={!!hero}>
  {@render hero?.()}
  <div class="sections">{@render children()}</div>
  <!-- Belongs to the page, so it softens what scrolls under the bar and never the bar. -->
  <div class="top"><Edge at="top" /></div>
</main>

<style>
  main { pointer-events: auto; padding-block: var(--clear); min-height: 100svh; }
  .hero { padding-top: 0; }
  .top { position: fixed; inset: 0 0 auto; pointer-events: none; }
  .sections { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-section); }
  .hero > .sections { padding-top: var(--space-section); }
</style>
