<!-- A box as big as a card, to look at something that only fills what it is in, like a shade. Or a stage, with one thing in the middle of it. For building only. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { art, shape = 'wide', stage, wide = false, children }: {
    /** A picture on the bottom of it. */
    art?: string;
    shape?: 'wide' | 'square';
    /** Room for one thing to stand in the middle: as high as a screen that still lets on there is more under it, or a box half as high, for above the options in a side. */
    stage?: 'screen' | 'half';
    /** On a stage: what stands there is a line and gets the width of one. */
    wide?: boolean;
    /** What fills it, or stands in the middle. */
    children?: Snippet;
  } = $props();
</script>

{#if stage}<div class="stage" class:half={stage === 'half'} data-corner={stage === 'half' ? '' : undefined}>{#if art && stage === 'half'}<img src={art} alt="" draggable="false" />{/if}<div class:wide>{@render children?.()}</div></div>
{:else}<div class="plate" data-corner data-shape={shape}>{#if art}<img src={art} alt="" draggable="false" />{/if}{@render children?.()}</div>{/if}

<style>
  .plate { position: relative; height: var(--size-card); max-width: 100%; aspect-ratio: var(--shape-wide); --corner: var(--radius); --side: var(--size-card); background: var(--fill-quiet); overflow: hidden; pointer-events: auto; }
  [data-shape='square'] { aspect-ratio: var(--shape-square); }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .stage { --room: calc(100svh - 2 * var(--reach-blur) - 2 * var(--space-section)); display: grid; grid-template-columns: minmax(0, 1fr); align-items: safe center; justify-items: center; min-height: var(--room); pointer-events: auto; }
  .half { --corner: var(--radius); --side: var(--size-panel); position: relative; height: calc(var(--room) / 2); min-height: 0; padding: var(--space-gap); background: var(--fill-quiet); overflow: hidden; }
  .stage > div { position: relative; max-width: 100%; }
  .stage > .wide { width: min(100%, var(--size-panel)); }
</style>
