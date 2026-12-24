<!--
  Lines that belong together, on one piece of glass. Every `Cell` in it is as round as the glass allows.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Surface from './Surface.svelte';
  let { label, material = 'glass', children }: {
    /** For a screen reader, when nothing on the page names them. */
    label?: string;
    /** A fill is for cells that already stand in glass. */
    material?: 'glass' | 'fill';
    /** Each one a `Cell`. */
    children: Snippet;
  } = $props();
</script>

<div data-arrives><Surface {material} size="panel" nest="tight"><div class="cells" role={label ? 'group' : undefined} aria-label={label}>{@render children()}</div></Surface></div>

<style>
  .cells { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-tight); }
</style>
