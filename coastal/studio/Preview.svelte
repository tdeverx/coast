<!-- What someone sets up, small, for above its options where the side covers the page. `Studio` draws it by itself. Use it alone for something that is not in a `Studio`, like a film that plays on behind the side. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Shade from '../materials/Shade.svelte';
  let { art, low = false, fill = false, behind, children }: {
    /** A picture behind it. */
    art?: string;
    /** It stands at the foot, where it is when it is used, like subtitles. */
    low?: boolean;
    /** It takes all of it, from edge to edge, and says itself what stands where. */
    fill?: boolean;
    /** What it stands on, in place of a picture. */
    behind?: Snippet;
    children: Snippet;
  } = $props();
</script>

<div class="preview" data-corner>
  {#if behind}{@render behind()}{:else if art}<img data-cover="out" src={art} alt="" draggable="false" />{#if !low}<Shade />{/if}{/if}
  {#if fill}<div class="all">{@render children()}</div>{:else}<div class="middle" class:low>{@render children()}</div>{/if}
</div>

<style>
  /* Half of what a screen has between its two blurs, so as much is left for the options. */
  .preview { --corner: var(--radius); --side: var(--size-panel); display: grid; position: relative; height: calc((100svh - 2 * var(--reach-blur) - 2 * var(--space-section)) / 2); background: var(--fill-quiet); overflow: hidden; pointer-events: auto; }
  /* What is drawn and the picture lie on each other, and one shows as the other goes. */
  .preview > :global(.swap) { position: absolute; inset: 0; }
  .all { position: absolute; inset: 0; overflow: hidden; }
  .middle { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); align-items: safe center; justify-items: center; padding: var(--space-gap); overflow: hidden; }
  .low { align-items: end; text-align: center; }
</style>
