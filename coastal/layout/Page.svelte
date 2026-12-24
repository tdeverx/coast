<!--
  The scrolling page: an optional hero that runs to every edge, then sections.
  It owns the edges, the space between sections and the room the bar and the player need.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Edge from './Edge.svelte';
  let { hero, aside = false, children }: {
    hero?: Snippet;
    /** Leaves the right side free, for a side that stays open next to the page. Not on a screen too small for both. */
    aside?: boolean;
    children: Snippet;
  } = $props();
  const read = () => scrollY > 24;
  /** A hero is seen as it is until something scrolls under the bar. */
  let past = $state(read());
</script>

<svelte:window onscroll={() => { past = read(); }} />

<main class:hero={!!hero}>
  {@render hero?.()}
  <div class="sections" class:aside>{@render children()}</div>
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
  .aside { padding-inline-end: clamp(0px, (100vw - 2 * var(--width-side)) * 1000, var(--width-side)); }
  .hero > .sections { padding-top: var(--space-section); }
</style>
