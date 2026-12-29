<!-- Concept piece, not in the kit: a widget in the sidebar. One number, one word for it, and what draws it. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Changing, Stack, Surface, Swap, Text } from '../../../coastal';
  let { title, number, word, children }: { title: string; number: string; word: string; children: Snippet } = $props();
</script>

<Stack gap="nest">
  <div data-beside data-ends="all"><Text as="h3">{title}</Text></div>
  <Surface material="glass" size="panel" nest>
    <div class="widget">
      <div class="says" data-ends><Changing role="title" text={number} /><Swap fit what={word}>{#snippet children(word)}<Text role="small" quiet>{word}</Text>{/snippet}</Swap></div>
      {@render children()}
    </div>
  </Surface>
</Stack>

<style>
  .widget { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-nest); }
  .says { display: flex; align-items: center; justify-content: space-between; min-height: var(--size-control); }
</style>
