<!-- A box as big as a card, to look at something that only fills what it is in, like a shade. For building only. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { art, shape = 'wide', children }: {
    /** A picture on the bottom of it. */
    art?: string;
    shape?: 'wide' | 'square';
    /** What fills it. */
    children?: Snippet;
  } = $props();
</script>

<div class="plate" data-corner data-shape={shape}>{#if art}<img src={art} alt="" draggable="false" />{/if}{@render children?.()}</div>

<style>
  .plate { position: relative; height: var(--size-card); max-width: 100%; aspect-ratio: var(--shape-wide); --corner: var(--radius); --side: var(--size-card); background: var(--fill-quiet); overflow: hidden; pointer-events: auto; }
  [data-shape='square'] { aspect-ratio: var(--shape-square); }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
</style>
