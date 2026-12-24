<!--
  The scrolling page: an optional hero that runs to every edge, then sections.
  It owns the edges, the space between sections and the room the bar and the player need.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Edge from './Edge.svelte';
  let { hero, children }: { hero?: Snippet; children: Snippet } = $props();
  const read = () => scrollY > 24;
  /** A hero is seen as it is until something scrolls under the bar. */
  let past = $state(read());
</script>

<svelte:window onscroll={() => { past = read(); }} />

<main class:hero={!!hero}>
  {@render hero?.()}
  <div class="sections">{@render children()}</div>
  <!-- They belong to the page, so they soften what scrolls under the bar and the player, and never those. -->
  <div class="top"><Edge at="top" by="focus" shown={!hero || past} /></div>
  <div class="bottom"><Edge at="bottom" /></div>
</main>

<style>
  main { pointer-events: auto; padding-block: var(--reach-blur); min-height: 100svh; }
  .hero { padding-top: 0; }
  .top, .bottom { position: fixed; inset: 0 0 auto; pointer-events: none; }
  .bottom { inset: auto 0 0; }
  .sections { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-section); }
  .hero > .sections { padding-top: var(--space-section); }
</style>
