<!-- A box as big as a card, to look at something that only fills what it is in, like a shade. Or a stage, with one thing in the middle of it. For building only. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { useMotion } from '../materials/linked.svelte';
  import { resized } from '../materials/resized';
  import { paint, type Pattern } from './pattern';
  let { art, shape = 'wide', stage, pattern, wide = false, width, children }: {
    /** A picture on the bottom of it. */
    art?: string;
    shape?: 'wide' | 'square';
    /** Room for one thing to stand in the middle: as high as a screen that still lets on there is more under it, or a box half as high, for above the options in a side. */
    stage?: 'screen' | 'half';
    /** On a stage, in place of a picture: marks on a colour, so it shows how glass bends and blurs. See `tools/pattern.ts`. */
    pattern?: Pattern;
    /** On a stage: what stands there is a line and gets the width of one. */
    wide?: boolean;
    /** On a stage: this many px wide instead, or as wide as there is room. */
    width?: number;
    /** What fills it, or stands in the middle. */
    children?: Snippet;
  } = $props();
  const { follow } = useMotion();
  const painted: Attachment<HTMLCanvasElement> = (node) => { const now = pattern; if (now) return resized(() => paint(node, now), node); };
</script>

{#if stage}<div class="stage" class:half={stage === 'half'} data-corner>{#if art}<img src={art} alt="" draggable="false" />{:else if pattern}<canvas aria-hidden="true" {@attach painted}></canvas>{/if}<div class:wide class:asked={width !== undefined} {@attach follow('--asked', () => width)}>{@render children?.()}</div></div>
{:else}<div class="plate" data-corner data-shape={shape}>{#if art}<img src={art} alt="" draggable="false" />{/if}{@render children?.()}</div>{/if}

<style>
  .plate { position: relative; height: var(--size-card); max-width: 100%; aspect-ratio: var(--shape-wide); --corner: var(--radius); --side: var(--size-card); background: var(--fill-quiet); overflow: hidden; pointer-events: auto; }
  [data-shape='square'] { aspect-ratio: var(--shape-square); }
  img, canvas { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .stage { --room: calc(100svh - 2 * var(--reach-blur) - 2 * var(--space-section)); display: grid; grid-template-columns: minmax(0, 1fr); align-items: safe center; justify-items: center; min-height: var(--room); --corner: var(--radius); --side: var(--size-panel); position: relative; padding: var(--space-gap); background: var(--fill-quiet); overflow: hidden; pointer-events: auto; }
  .half { height: calc(var(--room) / 2); min-height: 0; }
  .stage > div { --asked: 0px; position: relative; max-width: 100%; }
  .stage > .wide { width: min(100%, var(--size-panel)); }
  .stage > .asked { width: min(100%, var(--asked)); }
</style>
