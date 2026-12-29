<!--
  What is on its way: empty shapes as large as what will stand there, with one light passing through all of them.
  So nothing moves when it comes. They only show once it takes a while: what is there in a moment never flashes them.
-->
<script lang="ts">
  import Shimmer from '../effects/Shimmer.svelte';
  import { waits } from '../tokens/hands';
  import Media from './Media.svelte';
  let { as = 'cards', shape = 'poster', caption = false, many, label = 'Loading' }: {
    /** A row of `Card`s, a `Note`, the `Tiles` of a list, or the words and the buttons of a `Hero`. */
    as?: 'cards' | 'note' | 'tiles' | 'words' | 'buttons';
    /** Of the cards. `wall`: a `World` as a wall. */
    shape?: 'poster' | 'wide' | 'square' | 'circle' | 'wall';
    /** Cards with their name under them. */
    caption?: boolean;
    /** How many cards or tiles. Without it, cards fill the widest screen and there are three tiles. */
    many?: number;
    /** What a screen reader says. */
    label?: string;
  } = $props();
  let shown = $state(false);
  $effect(() => { const wait = setTimeout(() => (shown = true), waits.settles); return () => clearTimeout(wait); });
  // by hand: enough to fill a wide screen
  const count = $derived(Array.from({ length: many ?? { cards: 14, tiles: 3, note: 1, words: 1, buttons: 1 }[as] }, (_, i) => i));
</script>

{#snippet line(role: 'hero' | 'body' | 'read' | 'small', wide: 'whole' | 'most' | 'half' | 'some')}<span class="line" data-role={role} data-wide={wide}></span>{/snippet}

<div class="waiting" role="status" aria-label={label} data-as={as} data-shown={shown || undefined}><Shimmer on={shown}>
  {#if as === 'cards'}<div class="cards">{#each count as i (i)}<div class="card" class:wall={shape === 'wall'}><Media name="" shape={shape === 'wall' ? 'wide' : shape} across={shape === 'wall'} />{#if caption}<div>{@render line('body', i % 2 ? 'most' : 'half')}{@render line('small', 'some')}</div>{/if}</div>{/each}</div>
  {:else if as === 'note'}<div class="note"><Media name="" shape="circle" size="control" /><div class="words">{@render line('body', 'most')}{@render line('small', 'half')}</div></div>
  {:else if as === 'tiles'}<div class="tiles">{#each count as i (i)}<div class="tile" data-corner></div>{/each}</div>
  {:else if as === 'words'}<div class="hero">{@render line('hero', 'most')}{@render line('body', 'half')}<div class="story">{@render line('read', 'whole')}{@render line('read', 'most')}</div></div>
  {:else}<div class="buttons"><span class="button"></span><span class="round"></span><span class="round"></span></div>{/if}
</Shimmer></div>

<style>
  .waiting { min-width: 0; pointer-events: none; }
  .waiting:not([data-shown]) { opacity: 0; }
  .waiting > :global(.shimmer) { width: 100%; }
  /* The row goes on past the side of the page, as the real one does. */
  .waiting[data-as='cards'] { overflow: clip; margin-inline-end: calc(-1 * var(--space-edge)); }
  .cards { display: flex; gap: var(--space-gap); }
  .card { flex: none; display: grid; gap: var(--space-nest); }
  /* by hand: the shape a `World` has as a wall */
  .wall { --outer-card: calc(var(--size-card) * 0.66); width: calc(var(--outer-card) * 3); max-width: var(--width-page); }
  /* As high as a line of that text, with a bar in it as high as its capitals. */
  .line { display: grid; align-items: center; font: var(--text-body); height: 1lh; }
  .line::before { content: ''; height: 1cap; border-radius: var(--radius-round); background: var(--fill-quiet); }
  .line[data-role='hero'] { font: var(--text-hero); }
  .line[data-role='read'] { font: var(--text-read); }
  .line[data-role='small'] { font: var(--text-small); }
  /* by hand: lines of different length read as text */
  [data-wide='most']::before { width: calc(100% * 0.75); }
  /* by hand: the same */
  [data-wide='half']::before { width: calc(100% * 0.5); }
  /* by hand: the same */
  [data-wide='some']::before { width: calc(100% * 0.35); }
  .note { display: flex; align-items: center; gap: var(--space-nest); }
  .words { flex: 1; min-width: 0; }
  .tiles { display: grid; gap: var(--space-tight); }
  .tile { --side: var(--size-control); --corner: var(--outer-corner, var(--radius)); height: var(--side); background: var(--fill-quiet); }
  .hero { display: grid; gap: var(--space-gap); max-width: var(--width-name); }
  .buttons { display: flex; gap: var(--space-gap); }
  .button, .round { width: var(--size-control); height: var(--size-control); border-radius: var(--radius-round); background: var(--fill-quiet); }
  .button { width: var(--size-dial); }
</style>
