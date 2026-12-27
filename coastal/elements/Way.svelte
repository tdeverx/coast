<!--
  A stop on the way through a story, for the one `Card` in it: it goes to another place when the order changes, or a line runs on from it, to one, to two or from two to one.
  It is only what stands round the card. The card stays the same card.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useMotion } from '../materials/linked.svelte';
  let { by = 0, on, spans = false, children }: {
    /** How many places further on it stands than where it comes in the row. All cards in it are as wide as each other. */
    by?: number;
    /** Where the line goes: to the next one, `apart` to the two after it, or `together` from two to one, which stands on the upper of them. */
    on?: 'next' | 'apart' | 'together';
    /** As high as both ways. */
    spans?: boolean;
    /** The `Card`. */
    children: Snippet;
  } = $props();
  const { follow } = useMotion();
</script>

<div class="way" data-spans={spans ? '' : undefined} data-on={on} {@attach follow('--by', () => by, 'push', '')}>
  {@render children()}
  {#if on === 'next'}<span class="thread"></span>{:else if on}<span class="fork"><span class="arms" data-corner></span></span>{/if}
</div>

<style>
  .way { --by: 0; --half: var(--outer-card, var(--size-card)); position: relative; transform: translateX(calc(var(--by) * (100% + var(--space-gap)))); }
  .way[data-spans] { grid-row: 1 / -1; align-self: center; }
  /* The gap after it is as long as a line can be seen in. */
  [data-on] { margin-inline-end: calc(var(--width-least) - var(--space-gap)); }
  .thread { position: absolute; top: calc((var(--half) - var(--size-line)) / 2); left: 100%; width: var(--width-least); height: var(--size-line); background: var(--fill-line); }
  /* From the middle of one to the middle of each of the other two. */
  .fork { position: absolute; left: 100%; width: var(--width-least); background: linear-gradient(var(--fill-line), var(--fill-line)) left / calc(100% / 2) var(--size-line) no-repeat; }
  .arms { --corner: var(--radius); --side: var(--size-control); position: absolute; inset: 0 0 0 calc((100% - var(--size-line)) / 2); border: var(--size-line) solid var(--fill-line); border-inline-end: 0; }
  .arms[data-corner] { border-start-end-radius: 0; border-end-end-radius: 0; }
  [data-on='together'] > .fork { rotate: 0.5turn; }
  .way { --fill-line: color-mix(in srgb, var(--ink) var(--opacity-line), var(--canvas)); }
  /* by hand: under each of the two stand two lines of words, as high as a control */
  [data-on='apart'] > .fork { --pair: calc((var(--size-panel) - var(--space-gap)) / 2); top: calc(100% / 2 - (var(--pair) + var(--size-control) + var(--space-nest) + var(--space-gap)) / 2 - var(--size-icon)); height: calc(var(--pair) + var(--size-control) + var(--space-nest) + var(--space-gap)); }
  [data-on='together'] > .fork { top: calc(var(--half) / 2); height: calc(100% + var(--space-gap)); }
</style>
