<!-- Concept piece, not in the kit: a widget in the sidebar. One number, one word for it, and what draws it. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Changing, Surface, Swap, Text } from '../../../coastal';
  import Part from './Part.svelte';
  let { title, number, word, children }: { title: string; number: string; word: string; children: Snippet } = $props();
</script>

<Part {title}><Surface material="glass" size="panel" nest>
  <div class="widget">
    <div class="says" data-ends><Changing role="title" text={number} /><Swap fit what={word}>{#snippet children(word)}<Text role="small" quiet>{word}</Text>{/snippet}</Swap></div>
    {@render children()}
  </div>
</Surface></Part>

<style>
  .widget { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-nest); }
  .says { display: flex; align-items: center; justify-content: space-between; min-height: var(--size-control); }
</style>
