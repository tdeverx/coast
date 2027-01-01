<!--
  The scrolling page: an optional hero that runs to every edge, then sections.
  It owns the space between sections and the room the bar and the player need. In a `Side`, which has that room itself, only the sections. On a card of `Sheets` it is as high as that. Nothing blurs it but what comes over it, like a `Caption`.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useLink, useMotion } from '../materials/linked.svelte';
  import { useSided } from './sided';
  import { useWithin } from './within';
  let { hero, aside = false, children }: {
    hero?: Snippet;
    /** Leaves the right side free, for a side that stays open next to the page. Not on a screen too small for both. */
    aside?: boolean;
    /** The sections. Without them the hero is all there is to the page, so make it a `full` one. */
    children?: Snippet;
  } = $props();
  const link = useLink(), { share } = useMotion(), sided = useSided(), within = useWithin();
  /** Goes up to the hero, for when something further down changed what it shows. */
  export function top() { link.glideTo(within?.() ?? (document.scrollingElement as HTMLElement), () => 0); }
</script>

<svelte:element this={within ? 'div' : 'main'} class="page" class:sided class:within={!!within} class:hero={!!hero} class:only={!children}>
  {@render hero?.()}
  {#if children}<div class="sections" {@attach share('--aside', () => aside, 'push')}>{@render children()}</div>{/if}
</svelte:element>

<style>
  .page { pointer-events: auto; padding-block: calc(var(--reach-blur) + var(--outer-head, 0px)) calc(var(--reach-blur) + var(--outer-foot, 0px)); min-height: 100svh; }
  /* On a card of `Sheets` nothing lies over it, so it only keeps clear of the card's own top, and of what goes along at the foot of the screen. */
  .within { padding-block: var(--space-section) var(--reach-blur); min-height: 100cqh; }
  .hero { padding-top: 0; }
  /* A `Side` has that room itself, and its sections begin where everything else in it does. */
  .sided { padding-block: 0; min-height: 0; }
  .sided > .sections { gap: var(--space-gap); margin-inline: calc(-1 * var(--space-edge)); }
  /* Nothing under a hero that is all there is, so there is nothing to scroll to either. Sections that turned out empty count as none. */
  .only, .hero:has(> .sections:empty) { padding-bottom: 0; overflow-y: clip; }
  .sections:empty { display: none; }
  .sections { --aside: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-section); padding-inline-end: calc(var(--aside) * clamp(0px, (100vw - 2 * var(--width-side)) * 1000, var(--width-side))); }
  .hero > .sections { padding-top: var(--space-section); }
</style>
