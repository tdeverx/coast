<!-- A picture in a box with the kit's corner. As wide as what it stands in and as high as its shape says, or it fills that. Pressed, it is a button. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { art, shape = 'wide', fill = false, focus = '50% 30%', label, pressed, onclick, children }: { art?: string; shape?: 'wide' | 'poster' | 'square'; /** As big as what it stands in. */ fill?: boolean; focus?: string; label?: string; pressed?: boolean; onclick?: (event: MouseEvent) => void; /** Stands on it. */ children?: Snippet } = $props();
</script>

{#snippet inside()}{#if art}<img src={art} alt="" draggable="false" style:object-position={focus} />{/if}{@render children?.()}{/snippet}
{#if onclick}<button type="button" class="pic {shape}" class:fill data-corner aria-label={label} aria-pressed={pressed} {onclick}>{@render inside()}</button>
{:else}<span class="pic {shape}" class:fill data-corner>{@render inside()}</span>{/if}

<style>
  .pic { --corner: var(--radius); --side: var(--size-card); position: relative; display: block; width: 100%; padding: 0; border: 0; overflow: hidden; background: var(--fill-quiet); color: inherit; font: inherit; text-align: start; }
  button.pic { cursor: pointer; }
  button.pic:focus-visible { outline: var(--size-line) solid var(--ink); outline-offset: var(--space-tight); }
  .wide { aspect-ratio: var(--shape-wide); }
  .poster { aspect-ratio: var(--shape-poster); }
  .square { aspect-ratio: var(--shape-square); }
  .fill { height: 100%; aspect-ratio: auto; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
</style>
