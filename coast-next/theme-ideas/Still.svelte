<!-- A picture from a film with a line of subtitles on it, as someone set them. Smaller than on a real screen, by `scale`. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Words, type Wording } from '../../coastal';
  import { small } from './said';
  let { look, art, words, shape = 'wide', scale = small, at = 'foot', children }: { look: Wording; art: string; words: string; shape?: 'wide' | 'square' | 'tall' | 'round' | 'free'; scale?: number; at?: 'foot' | 'middle'; children?: Snippet } = $props();
</script>

<div class="still" data-shape={shape} data-at={at} data-corner={shape === 'round' ? undefined : ''}>
  <img src={art} alt="" draggable="false" />
  <div class="said"><Words {...look} size={look.size * scale}>{words}</Words></div>
  {@render children?.()}
</div>

<style>
  .still { position: relative; width: 100%; aspect-ratio: var(--shape-wide); --corner: var(--radius); --side: var(--size-control); overflow: hidden; display: grid; align-items: end; background: var(--fill-quiet); box-sizing: border-box; }
  [data-shape='square'] { aspect-ratio: var(--shape-square); }
  [data-shape='tall'] { aspect-ratio: var(--shape-poster); }
  [data-shape='free'] { aspect-ratio: auto; height: 100%; }
  [data-shape='round'] { aspect-ratio: var(--shape-square); border-radius: var(--radius-round); }
  [data-at='middle'] { align-items: center; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .said { position: relative; padding: var(--space-gap) var(--space-nest); min-width: 0; }
</style>
