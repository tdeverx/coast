<!--
  A row with something that opens right under it, in the page itself. What stands further down makes way, and the page goes along until all of it is in sight.
-->
<script lang="ts" generics="T extends string | number | boolean | object">
  import { untrack, type Snippet } from 'svelte';
  import { useLink } from '../materials/linked.svelte';
  import Swap from '../materials/Swap.svelte';
  import { reveal } from './reveal';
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
    const from = node;
    return untrack(() => reveal(link, from));
  });
</script>

<div class="unfolds">
  {@render row()}
  <div class="under" bind:this={node}><Swap fit="high" {id} {what}>{#snippet children(what, here)}<div class="in">{@render inside(what, here)}</div>{/snippet}</Swap></div>
</div>
{#snippet inside(what: T, here: boolean)}{@render children(what, here)}{/snippet}

<style>
  .unfolds { min-width: 0; }
  .under { overflow: clip; scroll-margin-block: var(--reach-blur) var(--outer-foot, 0px); }
  .in { padding-block-start: var(--space-section); }
</style>
