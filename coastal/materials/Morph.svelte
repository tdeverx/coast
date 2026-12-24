<!--
  One piece of glass that opens into several. The first is always there, the rest grow out of it and go back in.
  It moves with push.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import GlassMorph from './liquid-glass/GlassMorph.svelte';
  import { motions } from '../tokens/motion';
  import { drawn } from './materials';
  let { open, pieces, material = 'glass', down = false }: {
    open: boolean;
    /** A surface each. The first one stays. */
    pieces: Snippet[];
    material?: 'glass' | 'clear';
    /** One under the other instead of side by side. */
    down?: boolean;
  } = $props();
</script>

<GlassMorph class="coastal-morph" expanded={open} {pieces} gap="var(--space-nest)" motion={motions.push} orientation={down ? 'vertical' : 'horizontal'} options={drawn(material)} />

<style>
  :global(.coastal-morph) { display: flex; align-items: center; width: max-content; }
</style>
