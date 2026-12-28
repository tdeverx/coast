<!--
  A picture in pieces, one for each thing there is to get. What someone has shows its piece, what is still to get is dark, so the picture is whole once they have all of it. Pointed at, a piece says what it is for.
-->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { resized } from '../materials/resized';
  import { gone } from './gone';
  import MosaicPiece from './MosaicPiece.svelte';
  type Piece = { name: string; line?: string; done?: boolean };
  let { art, pieces, at = $bindable(), onpick }: {
    /** A wide picture. */
    art: string;
    /** In the order they lie, from the top left. A few more or less than fill the last line is no trouble: the last ones are wider. */
    pieces: Piece[];
    /** Which one is pointed at or was pressed, counted from 0. */
    at?: number;
    onpick?: (piece: number) => void;
  } = $props();
  let narrow = $state(false);
  /** by hand: as many side by side as make a piece a little wider than it is high, and never so few that one is a picture of its own */
  const across = $derived(Math.max(narrow ? 4 : 8, Math.ceil(Math.sqrt(pieces.length * (narrow ? 0.8 : 1.2))))), down = $derived(Math.ceil(pieces.length / across)), last = $derived(pieces.length - across * (down - 1));
  const place = (i: number) => { const line = Math.floor(i / across), many = line === down - 1 ? last : across, x = i % across; return { left: x / many, wide: 1 / many, top: line / down, high: 1 / down }; };
  const size: Attachment<HTMLElement> = (node) => resized(() => { narrow = node.clientWidth < 2 * parseFloat(getComputedStyle(node).getPropertyValue('--size-panel')); }, node);
</script>

<div class="mosaic" class:narrow {@attach size}>
  <!-- svelte-ignore a11y_no_static_element_interactions (it only hears when a pointer has left all of them) -->
  <div class="all" onpointerleave={() => { at = undefined; }}>{#each pieces as piece, i (i)}<MosaicPiece {...piece} {art} place={place(i)} near={at === i} onpoint={() => { at = i; }} onclick={() => { at = i; onpick?.(i); }} />{/each}</div>
  <img class="hides" src={art} alt="" onerror={gone} />
</div>

<style>
  .mosaic { position: relative; width: 100%; max-height: calc(100svh - var(--reach-blur)); aspect-ratio: var(--shape-wide); }
  .narrow { aspect-ratio: var(--shape-square); }
  .all { position: absolute; inset: calc(var(--space-tight) / -2); }
  /* Asked for once, so every piece has it at the same moment. */
  .hides { display: none; }
</style>
