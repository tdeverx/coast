<!-- `Tile`s of every size on one grid, four parts wide. The first ones come with the list. After that, each new one comes into focus by itself. -->
<script lang="ts" generics="T extends TileContent">
  import type { Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { useMotion } from '../materials/linked.svelte';
  import { nearScreen } from '../materials/near';
  import Text from './Text.svelte';
  import Tile from './Tile.svelte';
  import Waiting from './Waiting.svelte';
  import type { TileContent } from './tile';
  let { tiles, lit, now = true, empty, loading = 0, onend, onpick, onpoint, end: last, under, lower, card, carded }: {
    tiles: T[];
    /** Which one the keys are on. */
    lit?: number;
    /** Whether these are the ones that count, and not the ones that are leaving. */
    now?: boolean;
    /** Said when there is nothing, or an `Empty` that also says what to do about it. */
    empty: string | Snippet;
    /** How many more are on their way, like from somewhere else. While there are, it does not say there is nothing. */
    loading?: number;
    /** Those on their way are about to come into sight, so they can be asked for. Said again whenever the tiles changed and that is still so. */
    onend?: () => void;
    onpick: (tile: T) => void;
    /** The pointer is on this one, to take the keys along. */
    onpoint?: (at: number) => void;
    /** What stands at the end of a tile, for those it gives something. */
    end?: Snippet<[tile: T]>;
    /** A line of its own under a tile. `lower` says which ones have it. */
    under?: Snippet<[tile: T]>;
    /** Which tiles have an `under`. */
    lower?: (tile: T) => boolean;
    /** Draws a title as the `Card` it is everywhere else, in a line. Hears whether the keys are on it. `carded` says which ones. */
    card?: Snippet<[tile: T, lit: boolean]>;
    /** Which tiles are a `card`. */
    carded?: (tile: T) => boolean;
  } = $props();
  const { arrive } = useMotion();
  let there = false;
  $effect(() => { there = true; });
  /** Looked at anew for other tiles, since what was in sight may not have moved. */
  const ends = (_: T[]): Attachment<HTMLElement> => (node) => nearScreen(node, (near) => { if (near) onend?.(); });
</script>

<!-- A name over some of them looks like the title of `Cells`, wherever the two stand. -->
{#snippet above(text: string, names: boolean)}<div class="above" class:names data-ends {@attach arrive(() => there)}><Text quiet={!names}>{text}</Text></div>{/snippet}

<div class="tiles">
  {#each tiles as tile, i (tile.id)}
    {#if tile.above}{@render above(tile.above, true)}{/if}
    <div class="slot" data-fit={tile.fit ?? 'line'} {@attach arrive(() => there)}>
      {#if card && carded?.(tile)}<div id={now ? tile.id : undefined} role="option" tabindex="-1" aria-selected={now && i === lit} aria-label={tile.says ?? tile.label} onpointermove={() => onpoint?.(i)}>{@render card(tile, now && i === lit)}</div>{:else}
      <Tile {tile} {now} lit={now && i === lit} onpick={() => onpick(tile)} onpoint={() => onpoint?.(i)} under={under && lower?.(tile) ? low : undefined}>{#snippet end()}{@render last?.(tile)}{/snippet}</Tile>{/if}
      {#snippet low()}{@render under?.(tile)}{/snippet}
    </div>
  {:else}{#if !loading}{#if typeof empty === 'string'}{@render above(empty, false)}{:else}<div class="slot" {@attach arrive(() => there)}>{@render empty()}</div>{/if}{/if}{/each}
  {#if loading}<div class="slot" {@attach now && ends(tiles)}><Waiting as="tiles" many={loading} /></div>{/if}
</div>

<style>
  .tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); align-content: start; gap: var(--space-tight); }
  .slot { grid-column: span 4; }
  [data-fit='tile'] { grid-column: span 1; }
  [data-fit='half'] { grid-column: span 2; }
  .above { grid-column: span 4; padding: var(--space-nest) 0 0; }
  /* As far from what is over it as one glass from the next, and with the gap of the grid as far from its own as a title from its glass. */
  .names { padding: var(--space-gap) 0 var(--space-tight); }
  .names:first-child { padding-top: var(--space-nest); }
</style>
