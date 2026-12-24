<!--
  A strip of material along one edge of the screen, clear on the inside and strongest at the edge.
  Along the top or the foot it covers one control's strip. Along a side it covers the column that stands there.
-->
<script lang="ts">
  import Material from '../materials/liquid-glass/Material.svelte';
  import Shade from '../materials/Shade.svelte';
  import { drawn } from '../materials/materials';
  let { at, shown = true, shade = false }: {
    at: 'top' | 'right' | 'bottom' | 'left';
    /** Fades it in and out. */
    shown?: boolean;
    /** Darkens along with the blur, for text to stand on. */
    shade?: boolean;
  } = $props();
</script>

<div class="edge" class:shown data-at={at} aria-hidden="true">
  <Material class="coastal-edge" options={drawn('blur', at)}>
    {#if shade}<Shade edge={at} />{/if}
  </Material>
</div>

<style>
  .edge { position: absolute; inset: 0; pointer-events: none; opacity: 0; visibility: hidden; transition: opacity var(--motion), visibility var(--motion); }
  .shown { opacity: 1; visibility: visible; }
  [data-at='top'] { bottom: auto; height: var(--reach-blur); }
  [data-at='bottom'] { top: auto; height: var(--reach-blur); }
  [data-at='right'] { left: auto; width: var(--reach-side); }
  [data-at='left'] { right: auto; width: var(--reach-side); }
  .edge > :global(.coastal-edge) { width: 100%; height: 100%; }
  /* Without the renderer there is no blur, only the shade. */
  .edge > :global(.coastal-edge[data-lg-fallback]) { background: none; border: 0; box-shadow: none; backdrop-filter: none; }
</style>
