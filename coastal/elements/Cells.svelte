<!--
  Lines that belong together, on one piece of glass. Every `Cell` in it is as round as the glass allows.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Surface from './Surface.svelte';
  let { material = 'glass', children }: {
    /** A fill is for cells that already stand in glass. */
    material?: 'glass' | 'fill';
    /** Each one a `Cell`. */
    children: Snippet;
  } = $props();
</script>

<Surface {material} size="panel" nest="tight">{@render children()}</Surface>
