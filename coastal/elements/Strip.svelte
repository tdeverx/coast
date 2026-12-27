<!--
  A strip of a picture round the one `Card`, for a row where the size of each says something: how long it takes, how often it was chosen, or which one you are at.
  It is only the size, and what stands over and under it. The card stays the same card, and answers as it does anywhere.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Blurred from '../materials/Blurred.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { gone } from './gone';
  import Heads from './Heads.svelte';
  import { useNearby } from './nearby.svelte';
  import type { Face } from './note';
  import Text from './Text.svelte';
  let { name, line, short, art, as = 'slice', part = 1, done, open = false, sealed = false, count, faces = [], children }: {
    /** Stands under it, as under a wide card, where it is wide enough for words. A `bar` opens to a poster, which says its own. */
    name: string;
    line?: string;
    /** For a `slice`: what stands under it while it is closed and too narrow for its name, like the number of an episode. */
    short?: string;
    /** A wide picture. For a `bar` a tall one. */
    art?: string;
    /** `slice`: narrow, and as wide as a wide card once it is `open`. `length`: as wide as it is long. `bar`: as high as it was chosen, and as wide as a poster while it is pointed at. */
    as?: 'slice' | 'length' | 'bar';
    /** How long or how high, where 1 is as wide as a wide card or as high as any card. */
    part?: number;
    /** How far someone is in it, from 0 to 1. What is still to come is dark. */
    done?: number;
    /** For a `slice`: this is the one that is open. */
    open?: boolean;
    /** For a `slice`: its picture would give something away, like an episode someone has not seen. It is out of focus until it is open. */
    sealed?: boolean;
    /** For a `bar`: what its height stands for, on top of it. */
    count?: string;
    /** For a `bar`: who they are, in place of the count. */
    faces?: Face[];
    /** The `Card`, wide and without a caption. It takes this as its `picture`. */
    children: Snippet<[picture: Snippet]>;
  } = $props();
  const { share, follow, focus, fade } = useMotion(), here = useNearby(undefined, true);
  const wide = $derived(as === 'length' || (as === 'slice' ? open : here.near));
</script>

{#snippet picture()}<span class="picture" data-corner>{#if art}{#if as === 'slice'}{#if sealed}<span class="seal"><Blurred {art} hides /></span>{/if}<img class="sharp" src={art} alt="" draggable="false" onerror={gone} {@attach fade(() => !sealed || open, 'push')} />{:else}<img src={art} alt="" draggable="false" onerror={gone} />{/if}{/if}{#if done !== undefined}<span class="ahead" {@attach follow('--done', () => done, 'push', '')}></span>{/if}</span>{/snippet}

<div class="strip" data-as={as} {@attach here.watch} {@attach share('--open', () => wide, 'push')} {@attach follow('--part', () => part, 'push', '')}>
  {#if as === 'bar'}<span class="top">{#if faces.length}<Heads {faces} small />{:else if count}<Text counts>{count}</Text>{/if}</span>{/if}
  <div class="card">{@render children(picture)}</div>
  {#if as !== 'bar'}<div class="under">{#if short}<div class="words short" {@attach focus(() => !wide, 'push')}><Text counts quiet>{short}</Text></div>{/if}<div class="words" {@attach focus(() => wide, 'push')}><Text as="p" lines={1}>{name}</Text>{#if line}<Text as="p" role="small" quiet lines={1}>{line}</Text>{/if}</div></div>{/if}
</div>

<style>
  .strip { --open: 0; --part: 1; --tall: var(--outer-card, var(--size-card)); --long: calc(var(--tall) * 16 / 9); --room: calc(100vw - 2 * var(--space-edge)); --high: var(--tall); --across: var(--long); --whole: min(var(--long), var(--room)); display: grid; gap: var(--space-nest); justify-items: center; } /* by hand: a wide card, as in tokens.css */
  [data-as='slice'] { --across: calc(var(--height-row) + var(--open) * (min(var(--long), var(--room)) - var(--height-row))); }
  [data-as='length'] { --across: min(calc(var(--long) * var(--part)), var(--room)); --whole: 100%; }
  [data-as='bar'] { --high: calc(var(--tall) * var(--part)); --long: max(var(--width-least), var(--high) * 2 / 3); --across: calc(var(--width-least) + var(--open) * (var(--long) - var(--width-least))); } /* by hand: a poster, as in tokens.css */
  .card { --outer-card: var(--high); }
  /* Closed it is as wide as a button with the nested gap round it, so its ends are round and run along with that button. Open it has the corner of every card. */
  [data-as='slice'] > .card { --outer-corner: calc(var(--height-row) / 2 + var(--open) * (var(--radius) - var(--height-row) / 2)); }
  .picture { --corner: var(--outer-corner, var(--radius)); --side: min(var(--high), var(--across)); position: relative; display: block; width: var(--across); height: var(--high); overflow: hidden; background: var(--fill-quiet); }
  /* It never grows or shrinks along, the strip only shows more of it. */
  img, .seal { position: absolute; top: 0; left: calc(100% / 2); translate: calc(-100% / 2); display: block; width: var(--whole); height: 100%; object-fit: cover; }
  .sharp { opacity: 0; visibility: hidden; }
  .ahead { --done: 0; position: absolute; inset: 0 0 0 calc(100% * var(--done)); background: linear-gradient(var(--ink), var(--ink)) left / var(--size-line) 100% no-repeat, var(--fill-shade); }
  /* As wide as the picture, however long the name is. Its room is there while it is closed, so nothing under the row moves. */
  .under { display: grid; width: 0; min-width: 100%; }
  .under > :global(*) { grid-area: 1 / 1; }
  .short { text-align: center; }
  .words { width: 0; min-width: 100%; opacity: 0; visibility: hidden; }
  .top { display: grid; align-items: center; min-height: var(--size-icon); }
</style>
