<!-- One frame of a strip of film, for the one `Card` in it: the holes above and under it run on into the next one, and the year is printed on the edge. The card stays the same card, without a corner of its own. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Text from './Text.svelte';
  let { art, edge, children }: {
    /** A wide picture. */
    art: string;
    /** What is printed on the edge, like the year. */
    edge?: string;
    /** The `Card`. It takes this as its `picture`. */
    children: Snippet<[picture: Snippet]>;
  } = $props();
</script>

{#snippet picture()}<span class="frame"><img src={art} alt="" draggable="false" /></span>{/snippet}

<div class="film"><span class="holes"></span><div class="card">{@render children(picture)}</div><span class="holes"></span>{#if edge}<span class="edge"><Text role="small" quiet counts>{edge}</Text></span>{/if}</div>

<style>
  /* It takes the place of the gap after it, so the strip never ends between two frames. */
  .film { --outer-corner: var(--space-tight); --hole: calc(var(--space-nest) + var(--space-tight)); position: relative; display: grid; gap: var(--space-nest); padding-block: var(--space-nest); margin-inline-end: calc(-1 * var(--space-gap)); background: var(--fill-quiet); }
  .card { margin-inline: var(--space-tight); }
  .frame { --corner: var(--space-tight); --side: var(--outer-card, var(--size-card)); position: relative; display: block; height: var(--outer-card, var(--size-card)); aspect-ratio: var(--shape-wide); max-width: calc(100vw - 2 * var(--space-edge)); overflow: hidden; }
  img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
  .holes { display: block; height: var(--space-nest); background: repeating-linear-gradient(to right, transparent 0 var(--space-tight), var(--canvas) var(--space-tight) calc(var(--space-tight) + var(--hole)), transparent calc(var(--space-tight) + var(--hole)) calc(2 * var(--space-tight) + var(--hole))); }
  .edge { position: absolute; inset: auto auto 100% var(--space-tight); }
</style>
