<!--
  Stands things in their layer, always the same distance from the edge.
  One thing, one panel wide. Or the strip along the top, with one thing on the left, one beside it that can open, and one on the right.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Swap from '../materials/Swap.svelte';
  import { screen } from '../tokens/screen';
  let { at, wide = false, above = false, shown = true, whole = false, children, start, beside, end, under, leave = 0, width = $bindable(0) }: {
    /** Middle of the foot, middle of the screen, the foot of the left side, or middle of the top. With `start`, `beside` or `end` it is the strip along the top. */
    at: 'bottom' | 'center' | 'left' | 'top';
    /** From edge to edge instead of one panel wide. */
    wide?: boolean;
    /** Leaves the strip along the bottom free, for the player. Or this much of it, in px, and it goes along when that changes. */
    above?: boolean | number;
    /** Lets it step aside, like when a film hides its controls. */
    shown?: boolean;
    /** What stands `beside` needs the whole strip, like a search on a phone. The rest steps aside. */
    whole?: boolean;
    /** The one thing that stands there. */
    children?: Snippet;
    /** In place of one thing: what stands on the left of the strip along the top. It takes the room it needs, up to what stands on the right. With `beside` it can come and go. */
    start?: Snippet;
    /** What stands right beside that, and can open from there. Hears how much room there is, in px. */
    beside?: Snippet<[room: number | undefined]>;
    /** What stands on the right of that strip. */
    end?: Snippet;
    /** With `beside`: a line of its own under all of that, for what has no room on the strip. */
    under?: Snippet;
    /** Room on the right of the strip, in px, for what stands there in another layer. */
    leave?: number;
    /** How wide what stands on the right is, to pass on as `leave`. */
    width?: number;
  } = $props();
  const { focus, follow, share } = useMotion();
  /** How wide the strip is, and what either end takes of it, the gap beside it too. */
  let strip = $state<number>(), head = $state<number>(), tail = $state<number>();
  const room = $derived(strip === undefined || head === undefined || tail === undefined ? undefined : strip - (whole ? 0 : head + tail));
</script>

{#snippet none()}{/snippet}

<div class="dock" class:ends={start || beside || end} class:three={beside} class:phone={screen.phone} class:wide class:above={above === true} data-at={at} inert={!shown} {@attach focus(() => shown)} {@attach follow('--above', () => (typeof above === 'number' ? above : 0), 'refocus')} {@attach share('--whole', () => whole)}>
  {#if start || beside || end}<div class="first" bind:clientWidth={head} inert={whole} {@attach focus(() => !whole)} {@attach share('--starts', () => !!start)}>{#if beside}<Swap fit id={start ? 'start' : 'none'} what={start ?? none}>{#snippet children(start)}{@render start()}{/snippet}</Swap>{:else}{@render start?.()}{/if}</div>{#if beside}<div class="beside" {@attach follow('--head', () => head, 'push')}>{@render beside(room)}</div>{/if}<div class="last" class:leaves={leave} bind:clientWidth={tail} bind:offsetWidth={width} style:width={leave ? `${leave}px` : undefined}>{@render end?.()}</div>{#if beside}<div class="strip" bind:clientWidth={strip}></div>{#if under && !whole}<div class="under">{@render under()}</div>{/if}{/if}
  {:else}<div>{@render children?.()}</div>{/if}
</div>

<style>
  .dock { --above: 0px; --whole: 0; position: absolute; inset: 0; padding: var(--space-edge) var(--space-edge) calc(var(--space-edge) + var(--above)); display: grid; justify-items: center; opacity: 0; visibility: hidden; pointer-events: none; }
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
  .three { grid-template-columns: max-content minmax(0, 1fr) max-content; justify-content: normal; column-gap: 0; }
  /* What is not there takes no gap either. */
  .three > .first { padding-inline-end: calc(var(--starts) * var(--space-gap)); }
  .phone > .first { padding-inline-end: calc(var(--starts) * var(--space-nest)); }
  .three > .last:is(.leaves, :not(:empty)) { box-sizing: content-box; padding-inline-start: var(--space-gap); }
  /* How it is when it has stepped aside. */
  .first { --starts: 0; opacity: 0; visibility: hidden; }
  /* With the strip to itself it reaches over both ends, from the edge. */
  .beside { --head: 0px; justify-self: start; translate: calc(-1 * var(--whole) * var(--head)); }
  .strip { position: absolute; inset: 0 var(--space-edge) auto; }
  .under { grid-column: 1 / -1; }
</style>
