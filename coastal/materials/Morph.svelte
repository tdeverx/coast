<!--
  One piece of glass that opens into several. The first is always there, the rest grow out of it and go back in.
  It moves with push.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import GlassMorph from './liquid-glass/GlassMorph.svelte';
  import { motions } from '../tokens/motion';
  import { drawn } from './materials';
  let { open, pieces, material = 'glass', down = false, left = false, width = $bindable(0) }: {
    open: boolean;
    /** A surface each. The first one stays. */
    pieces: Snippet[];
    material?: 'glass' | 'clear';
    /** One under the other instead of side by side. */
    down?: boolean;
    /** They break off to the left, and the first stays exactly where it is. For something at the right edge. */
    left?: boolean;
    /** How wide the first one is by itself, to pass on to what stands beside it when closed. */
    width?: number;
  } = $props();
</script>

<GlassMorph class="coastal-morph" expanded={open} {pieces} gap="var(--space-nest)" motion={motions.push} orientation={down ? 'vertical' : left ? 'left' : 'horizontal'} bind:first={width} options={drawn(material)} />

<style>
  :global(.coastal-morph) { display: flex; align-items: center; width: max-content; }
</style>
