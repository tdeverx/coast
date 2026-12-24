<!--
  A strip of material along one edge of the screen, clear on the inside and strongest at the edge.
  Along the top or the foot it covers one control's strip. Along a side it covers the column that stands there.
-->
<script lang="ts">
  import Material from '../materials/liquid-glass/Material.svelte';
  import Shade from '../materials/Shade.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { drawn } from '../materials/materials';
  let { at, shown = true, shade = false, falloff }: {
    at: 'top' | 'right' | 'bottom' | 'left';
    /** Slides it in from its edge, and out again. */
    shown?: boolean;
    /** Darkens along with the blur, for text to stand on. */
    shade?: boolean;
    /** The side its opacity falls off to, on the curve of the blur, for a strip that ends in the middle of the screen. It runs that much wider there, so what stands on it keeps the full blur. */
    falloff?: 'top' | 'right' | 'bottom' | 'left';
  } = $props();
  const { slide } = useMotion();
</script>

<div class="edge" data-at={at} data-falloff={falloff} aria-hidden="true" {@attach slide(() => shown, 'push')}>
  <Material class="coastal-edge" options={drawn('blur', at, falloff)}>
    {#if shade}<Shade edge={at} />{/if}
  </Material>
</div>

<style>
  .edge { position: absolute; inset: 0; pointer-events: none; visibility: hidden; }
  /* It goes on past the screen as far as everything else that a blur has to see there, so it never ends in sight, also when the spring lands. */
  [data-at='top'] { inset-block: calc(-1 * var(--space-section)) auto; height: calc(var(--reach-blur) + var(--space-section)); translate: 0 -100%; }
  [data-at='bottom'] { inset-block: auto calc(-1 * var(--space-section)); height: calc(var(--reach-blur) + var(--space-section)); translate: 0 100%; }
  [data-at='right'] { inset-inline: auto calc(-1 * var(--space-section)); width: calc(var(--reach-side) + var(--space-section)); translate: 100%; }
  [data-at='left'] { inset-inline: calc(-1 * var(--space-section)) auto; width: calc(var(--reach-side) + var(--space-section)); translate: -100%; }
  [data-falloff='left'] { left: calc(-1 * (var(--reach-blur) + var(--space-section))); }
  [data-falloff='right'] { right: calc(-1 * (var(--reach-blur) + var(--space-section))); }
  [data-falloff='top'] { top: calc(-1 * (var(--reach-blur) + var(--space-section))); }
  [data-falloff='bottom'] { bottom: calc(-1 * (var(--reach-blur) + var(--space-section))); }
  .edge > :global(.coastal-edge) { width: 100%; height: 100%; }
  /* Without the renderer there is no blur, only the shade. */
  .edge > :global(.coastal-edge[data-lg-fallback]) { background: none; border: 0; box-shadow: none; backdrop-filter: none; }
</style>
