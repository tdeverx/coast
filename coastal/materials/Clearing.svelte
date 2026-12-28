<!-- What is in it, as sharp as something is near: at first only its colours. The browser blurs the picture itself, so it is worked out for each step and not for what lies behind. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useMotion } from './linked.svelte';
  let { clear, children }: {
    /** From 0, only its colours, to 1, sharp. */
    clear: number;
    children: Snippet;
  } = $props();
  const { follow } = useMotion();
</script>

<div {@attach follow('--clear', () => clear, 'refocus', '')}>{@render children()}</div>

<style>
  /* by hand: a quarter larger while it is soft, so where the blur runs out is never seen, and how grey and dark its colours are at first */
  div { --clear: 0; position: absolute; inset: 0; scale: calc(1.25 - 0.25 * var(--clear)); filter: blur(calc((1 - var(--clear)) * var(--space-edge))) saturate(calc(0.5 + 0.5 * var(--clear))) brightness(calc(0.6 + 0.4 * var(--clear))); }
</style>
