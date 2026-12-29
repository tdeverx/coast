<!-- One number, what it counts, and what draws it. The number and its word change in their place. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Titled from '../layout/Titled.svelte';
  import Swap from '../materials/Swap.svelte';
  import Changing from './Changing.svelte';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  let { title, number, word, children }: {
    /** Stands over it. */
    title: string;
    /** As it is said, like `9h 42m`. */
    number: string;
    /** What that is, or of when. */
    word: string;
    /** Draws it, like `Bars`. */
    children: Snippet;
  } = $props();
</script>

<Titled {title}><Surface material="glass" size="panel" nest>
  <div class="widget">
    <div class="says" data-ends><Changing role="title" text={number} /><Swap fit what={word}>{#snippet children(word)}<Text role="small" quiet>{word}</Text>{/snippet}</Swap></div>
    {@render children()}
  </div>
</Surface></Titled>

<style>
  .widget { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-nest); }
  .says { display: flex; align-items: center; justify-content: space-between; min-height: var(--size-control); }
</style>
