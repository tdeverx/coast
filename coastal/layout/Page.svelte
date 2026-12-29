<!--
  The scrolling page: an optional hero that runs to every edge, then sections.
  It owns the space between sections and the room the bar and the player need. In a `Side`, which has that room itself, only the sections. Nothing blurs it but what comes over it, like a `Caption`.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useLink, useMotion } from '../materials/linked.svelte';
  import { useSided } from './sided';
  let { hero, aside = false, children }: {
    hero?: Snippet;
    /** Leaves the right side free, for a side that stays open next to the page. Not on a screen too small for both. */
    aside?: boolean;
    /** The sections. Without them the hero is all there is to the page, so make it a `full` one. */
    children?: Snippet;
  } = $props();
  const link = useLink(), { share } = useMotion(), sided = useSided();
  /** Goes up to the hero, for when something further down changed what it shows. */
  export function top() { link.glideTo(document.scrollingElement as HTMLElement, () => 0); }
  let whole = $state<HTMLElement>(), sections = $state<HTMLElement>();
  /** Goes down to the first section, for something in the hero that is about what stands there. */
  export function down() {
    const scroller = document.scrollingElement as HTMLElement, first = sections?.firstElementChild;
    if (whole && first) link.glideTo(scroller, () => scroller.scrollTop + first.getBoundingClientRect().top - parseFloat(getComputedStyle(whole!).paddingBottom));
  }
</script>

<main bind:this={whole} class:sided class:hero={!!hero} class:only={!children}>
  {@render hero?.()}
  {#if children}<div class="sections" bind:this={sections} {@attach share('--aside', () => aside, 'push')}>{@render children()}</div>{/if}
</main>

<style>
  main { pointer-events: auto; padding-block: var(--reach-blur); min-height: 100svh; }
  .hero { padding-top: 0; }
  /* A `Side` has that room itself, and its sections begin where everything else in it does. */
  .sided { padding-block: 0; min-height: 0; }
  .sided > .sections { gap: var(--space-gap); margin-inline: calc(-1 * var(--space-edge)); }
  .only { padding-bottom: 0; }
  .sections { --aside: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-section); padding-inline-end: calc(var(--aside) * clamp(0px, (100vw - 2 * var(--width-side)) * 1000, var(--width-side))); }
  .hero > .sections { padding-top: var(--space-section); }
</style>
