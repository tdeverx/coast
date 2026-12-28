<!-- Concept piece, not in the kit: a picture as sharp as something is near. The blur is the browser's own on the picture itself, so it is only worked out when that changes. -->
<script lang="ts">
  import Media from '../../../coastal/elements/Media.svelte';
  import { useMotion } from '../../../coastal/materials/linked.svelte';
  let { art, name, clear }: { art: string; name: string; /** From 0, only its colours, to 1, sharp. */ clear: number } = $props();
  const { follow } = useMotion();
</script>

<div {@attach follow('--clear', () => clear, 'refocus', '')}><Media {art} {name} /></div>

<style>
  div { --clear: 0; }
  div :global(img) { scale: calc(1.25 - 0.25 * var(--clear)); filter: blur(calc((1 - var(--clear)) * var(--space-edge))) saturate(calc(0.5 + 0.5 * var(--clear))) brightness(calc(0.6 + 0.4 * var(--clear))); }
</style>
