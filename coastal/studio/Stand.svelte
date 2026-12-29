<!--
  Something an app draws itself, like a thing in 3D, over all of a `Studio` that has `fill`. Beside an open side it is as wide as what is left, so it can step back to fit there. It takes that size at once and then only moves along.
  It can leave for the whole screen: `lend` hands it to an element there, such as that of a `Stage`, and gives back what brings it home. So there is only ever one of it, and nothing is drawn twice.
  Glass does not look at it. It may change with every frame, and all glass on the screen would be drawn again each time.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Dots from '../materials/Dots.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Swap from '../materials/Swap.svelte';
  let { small = false, aside = false, dots = false, children }: {
    /** It stands above its options, in a part of the screen. A `Studio` says so. */
    small?: boolean;
    /** The side is open beside it. */
    aside?: boolean;
    /** The dots of a canvas behind it, from edge to edge. */
    dots?: boolean;
    /** What is drawn. It fills what it is given, and sees by itself when that changes. */
    children: Snippet;
  } = $props();
  const { share } = useMotion();
  let place: HTMLElement, own: HTMLElement, lent = $state(false);
  /** Where it stands on the screen, for something that flies back to it. */
  export const where = () => place.getBoundingClientRect();
  /** To this element, with the keyboard if it can have that. What comes back brings it home. */
  export function lend(to: HTMLElement): () => void {
    to.append(own);
    lent = true;
    // A moment later, so a `Stage` remembers who had the keyboard before, and gives it back to them.
    queueMicrotask(() => { if (lent) own.querySelector<HTMLElement>('[tabindex]')?.focus({ preventScroll: true }); });
    return () => {
      if (own.parentElement !== to) return;
      // It had the keyboard for as long as it was all there was.
      if (own.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
      place.append(own);
      lent = false;
    };
  }
</script>

<div class="under"><Swap id={String(dots)} what={{ dots }}>{#snippet children(now)}{#if now.dots}<Dots />{/if}{/snippet}</Swap></div>
<div class="stand" class:small class:aside bind:this={place} {@attach share('--beside', () => aside)}><div class="own" class:lent data-lg-ignore bind:this={own}>{@render children()}</div></div>

<style>
  .under { position: absolute; inset: 0; overflow: hidden; }
  .under > :global(.swap) { position: absolute; inset: 0; }
  .stand { --beside: 0; position: absolute; inset: 0; translate: calc(var(--beside) * var(--width-side) / -2); }
  /* by hand: half of the side, which is how far the middle moves */
  .aside { right: var(--width-side); translate: calc((1 - var(--beside)) * var(--width-side) / 2); }
  .small { translate: none; }
  .own { position: absolute; inset: 0; }
  /* It is as large as the canvas, so its ring goes inside, or only a side of it would show. On the whole screen there is nothing else to tell it from. */
  .own :global(:focus-visible) { outline-offset: calc(-1 * var(--size-line)); }
  .lent :global(:focus-visible) { outline: none; }
</style>
