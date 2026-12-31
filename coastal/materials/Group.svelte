<!--
  Surfaces of the same glass that belong together. Close to each other they flow into one shape, like drops.
  One inside another is part of it, so what stands in either can flow together.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import GlassGroup from './liquid-glass/GlassGroup.svelte';
  import { drawn } from './materials';
  import { light } from './light.svelte';
  import { doing, useTheme } from './theme';
  import { useMaterialGroup } from './liquid-glass/surface-context';
  // Over paper every piece of it is shaded, so the words on it stay light.
  const within = !!useMaterialGroup(), here = useTheme();
  let { material = 'glass', gap = 'nest', at = 'middle', down = false, end = false, children }: {
    /** The finish they share. */
    material?: 'glass' | 'clear';
    /** At `tight` they touch and flow together, at `gap` they stay apart. */
    gap?: 'tight' | 'nest' | 'gap';
    /** How they line up when they are not all as high. */
    at?: 'middle' | 'top' | 'bottom';
    /** Under each other, as wide as there is room, instead of side by side. */
    down?: boolean;
    /** Those under each other stand at the far end, each as wide as what it says. */
    end?: boolean;
    children: Snippet;
  } = $props();
</script>

{#if within}<div class="coastal-group" data-gap={gap} data-at={at} data-down={down ? '' : undefined} data-end={end ? '' : undefined}>{@render children()}</div>
{:else}{@const of = here()}{@const made = drawn(material, undefined, undefined, undefined, 1, { grouped: true, of })}{@const alone = made.plain ? undefined : drawn(material, undefined, undefined, undefined, 1, { of })}<GlassGroup apart={alone?.plain && alone} flows={doing(material === 'clear' ? of.primary : of.secondary, of).flows} class="coastal-group" data-gap={gap} data-at={at} data-down={down ? '' : undefined} data-end={end ? '' : undefined} options={light.on ? { ...made, adaptive: false } : made}>{@render children()}</GlassGroup>{/if}

<style>
  :global(.coastal-group) { display: flex; align-items: center; width: max-content; max-width: 100%; }
  :global(.coastal-group[data-at='top']) { align-items: start; }
  :global(.coastal-group[data-at='bottom']) { align-items: end; }
  :global(.coastal-group[data-down]) { flex-direction: column; align-items: stretch; width: auto; }
  :global(.coastal-group[data-down][data-end] > *) { align-self: end; }
  :global(.coastal-group[data-gap='tight']) { gap: var(--space-tight); }
  :global(.coastal-group[data-gap='nest']) { gap: var(--space-nest); }
  :global(.coastal-group[data-gap='gap']) { gap: var(--space-gap); }
</style>
