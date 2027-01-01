<!--
  A narrow slice of a picture round the one `Card`, for a row where all the parts of one thing stand side by side, like the episodes of a season. One of them can be open, and is as wide as any wide card.
  It is only the size, and what stands under it. The card stays the same card, and answers as it does anywhere. It is made once it comes near, so a row can hold every episode there is.
-->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import Blurred from '../materials/Blurred.svelte';
  import type { Attachment } from 'svelte/attachments';
  import { useMotion } from '../materials/linked.svelte';
  import { nearScreen } from '../materials/near';
  import { firstOf, missed } from './missing';
  import Text from './Text.svelte';
  import Named from './Named.svelte';
  let { name, line, short, art, open = false, sealed = false, children }: {
    /** Stands under it while it is open, as under a wide card. */
    name: string;
    line?: string;
    /** Stands under it while it is closed and too narrow for its name, like the number of an episode. */
    short?: string;
    /** A wide picture, or several to try in turn, see `Media`. */
    art?: string | string[];
    /** This is the one that is open. */
    open?: boolean;
    /** Its picture would give something away, like an episode someone has not seen. It is out of focus until it is open. */
    sealed?: boolean;
    /** The `Card`, wide and without a caption. It takes this as its `picture`. */
    children: Snippet<[picture: Snippet]>;
  } = $props();
  const { share, focus, fade } = useMotion();
  /** It is about to be in sight, or was. Until then only its room is there. */
  let made = $state(false);
  /** Closed and far away it is one empty element, as wide and as high as it will be. A row can hold thousands of those. */
  const drawn = $derived(made || open);
  const nears: Attachment<HTMLElement> = (node) => { if (untrack(() => made)) return; const stop = nearScreen(node, (near) => { if (near) { stop(); made = true; } }); return stop; };
  const all = $derived(typeof art === 'string' ? [art] : art ?? []);
  /** How many of them did not load. */
  let past = $state(0);
  const at = $derived(firstOf(all, past)), shown = $derived(all[at]);
  const fail = () => { if (shown) missed(shown); past = at + 1; };
  $effect.pre(() => { if (!drawn) return; void all.join('\n'); past = 0; });
</script>

{#snippet picture()}<span class="picture" data-corner>{#if shown}{#if sealed}<span class="seal"><Blurred art={shown} hides /></span>{/if}{#key shown}<img src={shown} alt="" loading="lazy" decoding="async" draggable="false" onerror={fail} {@attach fade(() => !sealed || open, 'push')} />{/key}{/if}</span>{/snippet}

<div class="strip" {@attach nears} {@attach drawn && share('--open', () => open, 'push')}>
  {#if drawn}<div class="card" data-strip>{#if made}{@render children(picture)}{/if}</div>
  <div class="under">{#if made}{#if short}<div class="words short" {@attach focus(() => !open, 'push')}><Text counts quiet>{short}</Text></div>{/if}<div class="words" {@attach focus(() => open, 'push')}><Named as="p" {name} {line} /></div>{/if}</div>{/if}
</div>

<style>
  .strip { --open: 0; --tall: var(--outer-card, var(--size-card)); --long: calc(var(--tall) * var(--shape-wide)); --whole: min(var(--long), var(--width-page)); --across: calc(var(--height-row) + var(--open) * (var(--whole) - var(--height-row))); display: grid; gap: var(--space-nest); justify-items: center; } /* by hand: a wide card, as in tokens.css */
  .strip:empty { width: var(--across); height: calc(var(--tall) + var(--space-nest)); }
  /* Closed it is as wide as a button with the nested gap round it, so its ends are round and run along with that button. Open it has the corner of every card. */
  .card { --outer-corner: calc(var(--height-row) / 2 + var(--open) * (var(--radius) - var(--height-row) / 2)); }
  .card { width: var(--across); height: var(--tall); }
  .picture { --corner: var(--outer-corner, var(--radius)); --side: min(var(--tall), var(--across)); position: relative; display: block; width: var(--across); height: var(--tall); overflow: hidden; background: var(--fill-quiet); }
  /* It never grows or shrinks along, the strip only shows more of it. */
  img, .seal { position: absolute; top: 0; left: calc(100% / 2); translate: calc(-100% / 2); display: block; width: var(--whole); height: 100%; object-fit: cover; }
  img { opacity: 0; visibility: hidden; }
  /* As wide as the picture, however long the name is. Its room is there while it is closed, so nothing under the row moves. */
  .under { display: grid; width: 0; min-width: 100%; }
  .under > :global(*) { grid-area: 1 / 1; }
  .short { text-align: center; }
  .words { width: 0; min-width: 100%; opacity: 0; visibility: hidden; }
</style>
