<!-- What is being said in a film, as subtitles. Someone picks how large it is, its font and colour, and what it stands on. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { colourOf, type Tint } from '../materials/theme';
  import { faces, wording } from '../tokens/words';
  import Surface from './Surface.svelte';
  let { size = wording.start, face = 'coast', tint = 'light', on = 'none', children }: {
    /** In percent of what they are by themselves. */
    size?: number;
    /** One of the fonts in `tokens/words.ts`. */
    face?: keyof typeof faces;
    /** The colour of the words. `light` is the ink. */
    tint?: Tint;
    /** What they stand on: nothing, a shadow round the letters, a dark the picture comes through, or one of the materials. */
    on?: 'none' | 'shadow' | 'dark' | 'clear' | 'glass';
    children: Snippet;
  } = $props();
  const colour = $derived(tint === 'light' ? undefined : colourOf(tint));
</script>

{#snippet said()}<p class:shadow={on === 'shadow'} style:--much={size / 100} style:color={colour}>{@render children()}</p>{/snippet}
<div class="words" style:--face={faces[face]}>
  {#if on === 'clear' || on === 'glass'}<div class="on"><Surface material={on} size="panel" fit>{@render said()}</Surface></div>
  {:else if on === 'dark'}<div class="on dark" data-corner><Surface material="none" size="panel" fit>{@render said()}</Surface></div>
  {:else}{@render said()}{/if}
</div>

<style>
  .words { --face: var(--font); font: var(--text-hero-long); font-family: var(--face); letter-spacing: var(--tracking-tight); text-align: center; }
  p { --much: 1; margin: 0; font-size: calc(1em * var(--much)); white-space: pre-line; }
  .shadow { text-shadow: 0 0 var(--size-line) var(--canvas), 0 0 var(--space-nest) var(--canvas); }
  .on { width: fit-content; max-width: 100%; margin-inline: auto; }
  .dark { --corner: var(--radius); --side: var(--size-panel); background: var(--fill-shade); }
</style>
