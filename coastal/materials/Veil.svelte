<!--
  The blur and the dark that words on a picture stand on, as in Everyday Coast's hero. It covers the picture it lies over.
  Under the words the picture keeps its light, loses its detail and ends in a sharp edge. On the other side it runs into the page.
  The blur goes on past the left of it by `--space-section`. Let the picture do that too, so there is something real to blur there.
-->
<script lang="ts">
  import Material from './liquid-glass/Material.svelte';
  import { drawn, fade, letting, onPicture } from './materials';
  import Plane from './Plane.svelte';
  import { resized } from './resized';
  let { narrow = false, blurred = true, card = false }: {
    /** The words are as wide as the picture. Then the blur and the dark come up from the foot, and there is a dark behind the bar too. */
    narrow?: boolean;
    /** Without a picture there is nothing to blur, and it only runs into the page. */
    blurred?: boolean;
    /** The picture is a card, with an edge of its own to keep. Then the dark stops at the shade there is everywhere else, and does not run into the page. */
    card?: boolean;
  } = $props();
  /** Hears how far it goes on past the picture, see `drawn`. */
  let over = $state(0);
  const measure = (node: HTMLElement) => resized(() => { over = parseFloat(getComputedStyle(node).getPropertyValue('--over')) || 0; }, node);
  const { wide, foot, across, none } = onPicture.dark;
</script>

<div class="veil" class:narrow class:card>
  {#if blurred}<div class="blur" {@attach measure}><Material class="coastal-veil" options={drawn('blur', narrow ? 'bottom' : 'left', undefined, undefined, 1, { words: true, over })} /></div>{/if}
  <!-- Over the blur, on a sheet of its own, or the blur would show the dark a second time. -->
  <Plane>
    {#if card}<div class="dark" style:background={fade('bottom', 'var(--fill-shade)')}></div>
    {:else if !blurred}<div class="dark" style:background={letting('to top', none)}></div>
    {:else if narrow}<div class="dark" style:background={letting('to top', foot)}></div>
    {:else}
      <div class="dark" style:background={letting('to top', wide.start)}></div>
      <div class="dark" style:background={letting('to top', wide.middle)} style:mask-image={letting('to right', across.middle)}></div>
      <div class="dark" style:background={letting('to top', wide.end)} style:mask-image={letting('to right', across.end)}></div>
    {/if}
  </Plane>
</div>

<style>
  .veil { position: absolute; inset: 0 0 0 calc(-1 * var(--space-section)); pointer-events: none; }
  /* by hand: as far as the words of a hero reach, measured from Everyday Coast */
  .blur { --over: var(--space-section); position: absolute; inset: 0 auto 0 0; width: calc((100% - var(--space-section)) * 0.6 + var(--space-section)); }
  /* by hand: the same, on a phone */
  .narrow .blur { --over: 0px; inset: auto 0 0; width: 100%; height: calc(100% * 0.52); }
  /* The card cuts it off, so it goes on past every side, or a lifted card shows a sharp line where the blur ends first. */
  .card.narrow .blur { --over: var(--space-nest); right: calc(-1 * var(--space-nest)); bottom: calc(-1 * var(--space-nest)); width: auto; }
  .blur > :global(.coastal-veil) { width: 100%; height: 100%; }
  /* It goes on a little under the picture, or a blur over both picks up a line of light where they end together. */
  .dark { position: absolute; inset: 0 0 calc(-1 * var(--space-nest)) var(--space-section); }
</style>
