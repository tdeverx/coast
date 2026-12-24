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
    /** Slides it in from its edge, and out again. */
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
  .edge { position: absolute; inset: 0; pointer-events: none; visibility: hidden; transition: translate var(--motion-push), visibility var(--motion-push); }
  /* It ends a little past the screen, so no gap shows when the spring lands. */
  [data-at='top'] { inset-block: calc(-1 * var(--space-nest)) auto; height: calc(var(--reach-blur) + var(--space-nest)); translate: 0 -100%; }
  [data-at='bottom'] { inset-block: auto calc(-1 * var(--space-nest)); height: calc(var(--reach-blur) + var(--space-nest)); translate: 0 100%; }
  [data-at='right'] { inset-inline: auto calc(-1 * var(--space-nest)); width: calc(var(--reach-side) + var(--space-nest)); translate: 100%; }
  [data-at='left'] { inset-inline: calc(-1 * var(--space-nest)) auto; width: calc(var(--reach-side) + var(--space-nest)); translate: -100%; }
  .shown { visibility: visible; translate: 0; }
  .edge > :global(.coastal-edge) { width: 100%; height: 100%; }
  /* Without the renderer there is no blur, only the shade. */
  .edge > :global(.coastal-edge[data-lg-fallback]) { background: none; border: 0; box-shadow: none; backdrop-filter: none; }
</style>
