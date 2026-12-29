<!-- Concept piece, not in the kit: 2 and 9. A `Card` with nothing on its face, and under it what was said, as wide as the card. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { card, children }: { card: Snippet; children: Snippet } = $props();
</script>

<div class="all"><div>{@render card()}</div><div class="said">{@render children()}</div></div>

<style>
  .all { align-self: start; flex: none; display: grid; align-content: start; gap: var(--space-gap); width: calc(var(--size-card) * var(--shape-wide)); }
  .said { display: grid; gap: var(--space-nest); width: 100%; }
</style>
