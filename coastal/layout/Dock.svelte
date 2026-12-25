<!--
  Stands things in their layer, always the same distance from the edge.
  One thing, one panel wide. Or the strip along the top, with one thing on the left, one in the middle and one on the right.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { screen } from '../tokens/screen';
  let { at, wide = false, above = false, shown = true, aside = false, whole = false, children, start, middle, end, under, leave = 0, width = $bindable(0) }: {
    /** Middle of the foot, middle of the screen, the foot of the left side, or middle of the top. With `start`, `middle` or `end` it is the strip along the top. */
    at: 'bottom' | 'center' | 'left' | 'top';
    /** From edge to edge instead of one panel wide. */
    wide?: boolean;
    /** Leaves the strip along the bottom free, for the player. Or this much of it, in px, and it goes along when that changes. */
    above?: boolean | number;
    /** Lets it step aside, like when a film hides its controls. */
    shown?: boolean;
    /** The side is open. What stands in the `middle` moves over, to the middle of what that leaves. On a small screen the side lies over it. */
    aside?: boolean;
    /** What stands in the `middle` needs the whole strip, like a search on a phone. The rest steps aside. */
    whole?: boolean;
    /** The one thing that stands there. */
    children?: Snippet;
    /** In place of one thing: what stands on the left of the strip along the top. It takes the room it needs, up to what stands on the right. */
    start?: Snippet;
    /** What stands in the middle of that strip. Without room for that it moves over, away from what stands on the right. Hears how much room there is, in px. */
    middle?: Snippet<[room: number | undefined]>;
    /** What stands on the right of that strip. */
    end?: Snippet;
    /** With a `middle`: a line of its own under all of that, for what has no room on the strip. */
    under?: Snippet;
    /** Room on the right of the strip, in px, for what stands there in another layer. */
    leave?: number;
    /** How wide what stands on the right is, to pass on as `leave`. */
    width?: number;
  } = $props();
  const { focus, follow, share } = useMotion();
  const pushed = $derived(!!middle && aside && !screen.narrow), free = $derived(pushed ? 0 : leave);
  /** How wide the strip is, and what either end takes of it, the gap beside it too. */
  let strip = $state<number>(), head = $state<number>(), tail = $state<number>();
  const room = $derived(strip === undefined || head === undefined || tail === undefined ? undefined : strip - (whole ? 0 : head + tail));
</script>

<div class="dock" class:ends={start || middle || end} class:three={middle} class:wide class:above={above === true} data-at={at} inert={!shown} {@attach focus(() => shown)} {@attach follow('--above', () => (typeof above === 'number' ? above : 0), 'refocus')} {@attach share('--whole', () => whole)} {@attach follow('--aside', () => Number(pushed), 'push', '')}>
  {#if start || middle || end}<div class="first" bind:clientWidth={head} inert={whole} {@attach focus(() => !whole)}>{@render start?.()}</div>{#if middle}<div class="middle" {@attach follow('--head', () => head, 'push')} {@attach follow('--tail', () => tail, 'push')} {@attach follow('--strip', () => strip, 'push')}>{@render middle(room)}</div>{/if}<div class="last" class:leaves={free} bind:clientWidth={tail} bind:offsetWidth={width} style:width={free ? `${free}px` : undefined}>{@render end?.()}</div>{#if middle}<div class="strip" bind:clientWidth={strip}></div>{#if under && !whole}<div class="under">{@render under()}</div>{/if}{/if}
  {:else}<div>{@render children?.()}</div>{/if}
</div>

<style>
  .dock { --above: 0px; --aside: 0; --whole: 0; position: absolute; inset: 0; padding: var(--space-edge) var(--space-edge) calc(var(--space-edge) + var(--above)); display: grid; justify-items: center; opacity: 0; visibility: hidden; pointer-events: none; }
  .dock > div { width: min(100%, var(--size-panel)); }
  .wide > div { width: 100%; }
  .above { padding-bottom: calc(var(--space-edge) + var(--height-row) + var(--space-gap)); }
  [data-at='bottom'] { align-items: end; }
  [data-at='left'] { align-items: end; justify-items: start; }
  [data-at='top'] { align-items: start; }
  [data-at='center'] { align-items: center; }
  /* The strip is only as high as what stands on it, so the page under it stays in reach. */
  .ends {
    inset: 0 0 auto;
    grid-template-columns: minmax(0, max-content) max-content;
    min-height: calc(var(--size-control) + 2 * var(--space-edge));
    justify-content: space-between;
    justify-items: normal;
    align-items: normal;
    gap: var(--space-gap);
    padding: var(--space-edge);
  }
  .ends > div:not(.leaves) { width: auto; }
  .three { grid-template-columns: repeat(2, minmax(0, 1fr)); justify-content: normal; column-gap: 0; padding-inline-end: calc(var(--space-edge) + var(--aside) * var(--width-side)); }
  .three > div:not(.under, .strip) { grid-row: 1; }
  .three > .first { grid-column: 1; justify-self: start; min-width: max-content; }
  .three > .last { grid-column: 2; justify-self: end; min-width: max-content; }
  /* What is not there takes no gap either. */
  .three > .first:not(:empty) { padding-inline-end: var(--space-gap); }
  .three > .last:is(.leaves, :not(:empty)) { box-sizing: content-box; padding-inline-start: var(--space-gap); }
  /* In the middle of the strip, until it would run over one of the ends: then it stands against that. With the strip to itself neither counts. */
  .middle {
    --head: 0px; --tail: 0px; --strip: 100vw; --beside: calc((var(--strip) - 100%) / 2);
    grid-column: 1 / -1; justify-self: center; min-width: max-content;
    translate: clamp(calc((1 - var(--whole)) * var(--head) - var(--beside)), 0px, calc(var(--beside) - (1 - var(--whole)) * var(--tail)));
  }
  .strip { position: absolute; inset: 0 calc(var(--space-edge) + var(--aside) * var(--width-side)) auto var(--space-edge); }
  .under { grid-column: 1 / -1; }
</style>
