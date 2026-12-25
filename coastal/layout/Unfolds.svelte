<!--
  A row with something that opens right under it, in the page itself. What stands further down makes way, and the page goes along until all of it is in sight.
-->
<script lang="ts" generics="T extends string | number | boolean | object">
  import { untrack, type Snippet } from 'svelte';
  import { useLink } from '../materials/linked.svelte';
  import Swap from '../materials/Swap.svelte';
  let { id, what, row, children }: {
    /** Which one is open. Another one takes its place. */
    id?: string;
    /** What is handed to `children`. Without it nothing is open. */
    what: T | undefined;
    /** The row it opens under, a `Section`. */
    row: Snippet;
    children: Snippet<[what: T, here: boolean]>;
  } = $props();
  const link = useLink();
  let node = $state<HTMLElement>();
  const is = $derived(what === undefined ? undefined : id);
  $effect(() => {
    if (is === undefined || !node) return;
    const from = node, page = document.scrollingElement as HTMLElement;
    // Down until its foot is in sight, never so far that its own top is under the strip along the top. Not up: it is under what was pressed.
    return untrack(() => {
      const first = page.scrollTop;
      return link.glideTo(page, () => { const { top, bottom } = from.getBoundingClientRect(), clear = parseFloat(getComputedStyle(from).scrollMarginTop) || 0; return Math.max(first, page.scrollTop + Math.min(bottom - innerHeight, top - clear)); });
    });
  });
</script>

<div class="unfolds">
  {@render row()}
  <div class="under" bind:this={node}><Swap fit="high" {id} {what}>{#snippet children(what, here)}<div class="in">{@render inside(what, here)}</div>{/snippet}</Swap></div>
</div>
{#snippet inside(what: T, here: boolean)}{@render children(what, here)}{/snippet}

<style>
  .unfolds { min-width: 0; }
  .under { overflow: clip; scroll-margin-top: var(--reach-blur); }
  .in { padding-block-start: var(--space-section); }
</style>
