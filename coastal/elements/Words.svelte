<!-- What is being said in a film, as subtitles. Someone picks how large it is, its colour, and what it stands on. What it stands on is drawn line by line, each as wide as its words. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { resized } from '../materials/resized';
  import { colourOf, type Tint } from '../materials/theme';
  import { wording } from '../tokens/words';
  import Surface from './Surface.svelte';
  import { linesOf } from './words';
  let { size = wording.start, tint = 'light', on = 'none', children }: {
    /** In percent of what they are by themselves. */
    size?: number;
    /** The colour of the words. `light` is the ink. */
    tint?: Tint;
    /** What they stand on: nothing, a shadow round the letters, a dark the picture comes through, or one of the materials. */
    on?: 'none' | 'shadow' | 'dark' | 'clear' | 'glass';
    children: Snippet;
  } = $props();
  const colour = $derived(tint === 'light' ? undefined : colourOf(tint));
  const stands = $derived(on === 'dark' || on === 'clear' || on === 'glass');
  /** The lines as they fall, read off the words themselves, so each can stand on its own piece. */
  let lines = $state.raw<string[]>([]);
  function read(node: HTMLElement) {
    const look = () => { const now = linesOf(node); if (now.join('\n') !== lines.join('\n')) lines = now; };
    const stop = resized(look, node), changed = new MutationObserver(look);
    changed.observe(node, { characterData: true, childList: true, subtree: true });
    return () => { stop(); changed.disconnect(); };
  }
</script>

<div class="words" class:stands style:--much={size / 100}>
  <!-- Where they stand on something, these are only measured: the same words, as wide as they may be. -->
  <p class="said" class:shadow={on === 'shadow'} style:color={colour} aria-hidden={stands || undefined} {@attach stands ? read : undefined}>{@render children()}</p>
  {#if stands}
    <div class="lines">
      <!-- Six is more than subtitles ever are, and whatever is over stands in the last. -->
      {#each lines.slice(0, wording.lines) as line, i (i)}
        <div class="on" class:dark={on === 'dark'} data-corner={on === 'dark' ? '' : undefined}><Surface material={on === 'glass' || on === 'clear' ? on : 'none'} size="panel" nest fit><p style:color={colour}>{line}</p></Surface></div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .words { --much: 1; display: grid; font: var(--text-hero-long); letter-spacing: var(--tracking-tight); text-align: center; }
  .words > * { grid-area: 1 / 1; min-width: 0; }
  p { margin: 0; font-size: calc(1em * var(--much)); white-space: pre-line; text-wrap: balance; }
  /* What a line stands on is wider than the line by its own edges, so the measured words leave that free. */
  .stands > .said { visibility: hidden; margin-inline: var(--space-nest); }
  .shadow { text-shadow: 0 0 var(--size-line) var(--canvas), 0 0 var(--space-nest) var(--canvas); }
  .lines { display: grid; justify-items: center; align-content: end; row-gap: var(--space-tight); }
  .on { width: fit-content; max-width: 100%; }
  .on p { white-space: pre; }
  .dark { --corner: var(--radius); --side: var(--size-panel); background: var(--fill-shade); }
</style>
