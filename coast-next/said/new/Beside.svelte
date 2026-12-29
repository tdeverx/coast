<!-- Concept piece, not in the kit: 8. The picture on one side and the whole conversation on the other, on the page itself. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { card, children }: { card: Snippet; children: Snippet } = $props();
</script>

<div class="all"><div class="card">{@render card()}</div><div class="said">{@render children()}</div></div>

<style>
  .all { display: grid; grid-template-columns: minmax(0, 3fr) minmax(var(--size-panel), 2fr); align-items: center; gap: var(--space-section); }
  .said { container-type: inline-size; min-width: 0; }
</style>
