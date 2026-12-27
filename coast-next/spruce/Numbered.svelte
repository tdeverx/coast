<!-- One title across the whole page, with the number it has in its collection, as large as half of the picture. A concept. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Cutout, screen } from '../../coastal';
  let { place, node = $bindable(), children }: { place: number; node?: HTMLElement; children: Snippet } = $props();
</script>

<div class="one" class:narrow={screen.narrow} bind:this={node}>{@render children()}<span class="number"><Cutout as="number" text={String(place)} /></span></div>

<style>
  .one { position: relative; }
  .number { position: absolute; inset: auto var(--space-section) var(--space-edge) auto; height: 50%; pointer-events: none; } /* by hand: half as high as the picture */
  .narrow .number { inset: calc(2 * var(--space-section) + var(--size-control)) var(--space-edge) auto auto; height: 25%; } /* by hand: over the words on a phone */
</style>
