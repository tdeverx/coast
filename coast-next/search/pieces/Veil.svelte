<!-- The blur the open bar stands on. Like Edge, but wide enough that the whole bar stands on the strong half of it. -->
<script lang="ts">
  import Material from '../../../coastal/materials/liquid-glass/Material.svelte';
  import Shade from '../../../coastal/materials/Shade.svelte';
  import { useMotion } from '../../../coastal/materials/linked.svelte';
  import { drawn } from '../../../coastal/materials/materials';
  let { shown }: { shown: boolean } = $props();
  const { slide } = useMotion();
</script>

<div class="veil" aria-hidden="true" {@attach slide(() => shown, 'push')}><Material class="bar-veil" options={drawn('blur', 'left')}><Shade edge="left" /></Material></div>

<style>
  .veil { position: absolute; inset: 0 auto 0 calc(-1 * var(--space-nest)); width: calc(var(--size-panel) + var(--reach-side) + var(--reach-blur)); translate: -100%; visibility: hidden; pointer-events: none; }
  .veil > :global(.bar-veil) { width: 100%; height: 100%; }
</style>
