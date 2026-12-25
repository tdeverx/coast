<!--
  The scrolling page: an optional hero that runs to every edge, then sections.
  It owns the space between sections and the room the bar and the player need. Nothing blurs it but what comes over it, like a `Caption`.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useLink, useMotion } from '../materials/linked.svelte';
  let { hero, aside = false, children }: {
    hero?: Snippet;
    /** Leaves the right side free, for a side that stays open next to the page. Not on a screen too small for both. */
    aside?: boolean;
    /** The sections. Without them the hero is all there is to the page, so make it a `full` one. */
    children?: Snippet;
  } = $props();
  const link = useLink(), { share } = useMotion();
  /** Goes up to the hero, for when something further down changed what it shows. Or back to how far down it was before that. */
  export function top(to = 0) { link.glideTo(document.scrollingElement as HTMLElement, () => to); }
</script>

<main class:hero={!!hero} class:only={!children}>
  {@render hero?.()}
  {#if children}<div class="sections" {@attach share('--aside', () => aside, 'push')}>{@render children()}</div>{/if}
</main>

<style>
  main { pointer-events: auto; padding-block: var(--reach-blur); min-height: 100svh; }
  .hero { padding-top: 0; }
  .only { padding-bottom: 0; }
  .sections { --aside: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-section); padding-inline-end: calc(var(--aside) * clamp(0px, (100vw - 2 * var(--width-side)) * 1000, var(--width-side))); }
  .hero > .sections { padding-top: var(--space-section); }
</style>
