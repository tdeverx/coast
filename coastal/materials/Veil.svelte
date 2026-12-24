<!--
  The blur and the dark that words on a picture stand on, as in Everyday Coast's hero. It covers the picture it lies over.
  Under the words the picture keeps its light and only loses its detail, and on the other side it runs into the page.
  The blur goes on past the left of it by `--space-section`. Let the picture do that too, so there is something real to blur there.
-->
<script lang="ts">
  import Material from './liquid-glass/Material.svelte';
  import { drawn, letting, onPicture } from './materials';
  import Plane from './Plane.svelte';
  let { narrow = false, blurred = true }: {
    /** The words are as wide as the picture. Then the blur and the dark come up from the foot, and there is a dark behind the bar too. */
    narrow?: boolean;
    /** Without a picture there is nothing to blur, and it only runs into the page. */
    blurred?: boolean;
  } = $props();
  const { wide, foot, across } = onPicture.dark;
</script>

<div class="veil" class:narrow>
  {#if blurred}<div class="blur"><Material class="coastal-veil" options={drawn('blur', narrow ? 'bottom' : 'left', undefined, undefined, 1, true)} /></div>{/if}
  <!-- Over the blur, on a sheet of its own, or the blur would show the dark a second time. -->
  <Plane>
    {#if !blurred}<div class="dark" style:background={letting('to top', wide.end)}></div>
    {:else if narrow}<div class="dark" style:background={letting('to top', foot)}></div>
    {:else}
      <div class="dark" style:background={letting('to top', wide.start)}></div>
      <div class="dark" style:background={letting('to top', wide.middle)} style:mask-image={letting('to right', across.middle)}></div>
      <div class="dark" style:background={letting('to top', wide.end.map(([at, much], i) => [at, i ? much : 1] as const))} style:mask-image={letting('to right', across.end)}></div>
    {/if}
  </Plane>
</div>

<style>
  .veil { position: absolute; inset: 0 0 0 calc(-1 * var(--space-section)); pointer-events: none; }
  .blur { position: absolute; inset: 0 auto 0 0; width: calc((100% - var(--space-section)) * 0.6 + var(--space-section)); }
  .narrow .blur { inset: auto 0 0; width: 100%; height: calc(100% * 0.52); }
  .blur > :global(.coastal-veil) { width: 100%; height: 100%; }
  /* It goes on a little under the picture, or a blur over both picks up a line of light where they end together. */
  .dark { position: absolute; inset: 0 0 calc(-1 * var(--space-nest)) var(--space-section); }
</style>
