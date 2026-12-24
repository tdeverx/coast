<!--
  Surfaces of the same glass that belong together. Close to each other they flow into one shape, like drops.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import GlassGroup from './liquid-glass/GlassGroup.svelte';
  import { drawn } from './materials';
  let { material = 'glass', gap = 'nest', at = 'middle', down = false, children }: {
    /** The finish they share. */
    material?: 'glass' | 'clear';
    /** At `tight` they touch and flow together, at `gap` they stay apart. */
    gap?: 'tight' | 'nest' | 'gap';
    /** How they line up when they are not all as high. */
    at?: 'middle' | 'top';
    /** Under each other, as wide as there is room, instead of side by side. */
    down?: boolean;
    children: Snippet;
  } = $props();
  // One of them growing can move the whole group. Steady keeps the glass that is shown in its place until the new one is drawn.
  const options = $derived({ ...drawn(material), steady: true });
</script>

<GlassGroup class="coastal-group" data-gap={gap} data-at={at} data-down={down ? '' : undefined} {options}>{@render children()}</GlassGroup>

<style>
  :global(.coastal-group) { display: flex; align-items: center; width: max-content; }
  :global(.coastal-group[data-at='top']) { align-items: start; }
  :global(.coastal-group[data-down]) { flex-direction: column; align-items: stretch; width: auto; }
  :global(.coastal-group[data-gap='tight']) { gap: var(--space-tight); }
  :global(.coastal-group[data-gap='nest']) { gap: var(--space-nest); }
  :global(.coastal-group[data-gap='gap']) { gap: var(--space-gap); }
</style>
