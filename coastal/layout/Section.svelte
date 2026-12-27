<!-- One titled part of a page. A row runs past both edges and always settles on a card, a list fills the width in columns, a whole one is as wide as the page, and cards stand under each other in as many rows as they need. -->
<script module lang="ts">
  const known = new WeakMap<object, string>();
  let many = 0;
  /** A name for each snippet. */
  const idOf = (what: object) => { if (!known.has(what)) known.set(what, `instead ${++many}`); return known.get(what); };
</script>
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Text from '../elements/Text.svelte';
  import Link from '../elements/Link.svelte';
  import { useAside } from './aside.svelte';
  import { provideRow } from './row.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Swap from '../materials/Swap.svelte';
  import { together } from '../materials/together';
  const side = useAside(), { share } = useMotion();
  provideRow();
  let { title, href, list = false, shown = '', at = 0, end, alone = false, aside = false, instead, children: content }: {
    title: string;
    /** The whole of it is there, and the title leads to it. */
    href?: string;
    /** As many columns one panel wide as fit, all in view, instead of a row that scrolls. `whole`: one column, for things that place themselves. `cards`: as many `Card`s beside each other as fit, never fewer than three round or square ones. */
    list?: boolean | 'whole' | 'cards';
    /** Which of several rows this is, like a season. Another one comes into focus in its place, and `children` hears which to draw. */
    shown?: string;
    /** What a row starts at, counted from 0. What comes before it is there to scroll back to. */
    at?: number;
    /** What chooses between the rows, beside the title. Under it where that is too narrow. */
    end?: Snippet;
    /** What chooses says it all, so the title is only heard. */
    alone?: boolean;
    /** A side stays open next to it, so what is in it ends clear of that. Not on a screen too small for both. */
    aside?: boolean;
    /** Stands in its place while there is nothing in it: a `Waiting`, or an `Empty` that says why. Another snippet is another thing, so it comes into focus as the one before goes. */
    instead?: Snippet;
    children: Snippet<[shown: string]>;
  } = $props();
  /** Only a row that is new goes to where it starts. Where someone scrolled to stays. */
  const start: Attachment<HTMLElement> = (node) => {
    const first = untrack(() => at);
    if (!first) return;
    return together(node, () => {
      const one = node.children[first];
      // By where it is laid out, not where it is drawn: what holds the row may still be growing into place.
      if (one instanceof HTMLElement) node.scrollLeft = one.offsetLeft - node.offsetLeft - parseFloat(getComputedStyle(node).paddingInlineStart);
    });
  };
</script>

<section class:railed={side.rail} aria-label={title} {@attach share('--beside', () => aside, 'push')}>
  <div class="title" class:over={list === 'whole'}>{#if end && alone}{:else if href}<h2><Link role="title" label={title} {href} /></h2>{:else}<Text as="h2" role="title">{title}</Text>{/if}{#if end}<div class="end">{@render end()}</div>{/if}</div>
  <Swap id={instead ? idOf(instead) : `content ${shown}`} what={{ instead, shown }}>{#snippet children(now)}
  {#if now.instead}<div class="instead">{@render now.instead()}</div>
  {:else if list === 'cards'}<div class="room"><div class="cards">{@render content(now.shown)}</div></div>
  {:else if list}<div class="list" class:whole={list === 'whole'}>{@render content(now.shown)}</div>{:else}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (the row scrolls, so the keyboard has to reach it) -->
  <div class="row" role="group" aria-label={title} tabindex="0" {@attach start}>{@render content(now.shown)}</div>
  {/if}{/snippet}</Swap>
</section>

<style>
  /* It ends clear of a `Rail`, where there is one. A row goes on under it. */
  section { --beside: 0; --clear: 0px; --end: calc(var(--space-edge) + var(--clear) + var(--beside) * clamp(0px, (100vw - 2 * var(--width-side)) * 1000, var(--width-side) - var(--clear))); display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-gap); }
  .railed { --clear: calc(var(--space-edge) + var(--size-control)); }
  h2 { margin: 0; font: inherit; }
  .title { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-gap); padding-inline: var(--space-edge) var(--end); }
  /* What is as wide as the page may go on under it, so it stands over that and lets every press past. */
  .over { position: relative; pointer-events: none; }
  .end { min-width: 0; max-width: 100%; pointer-events: auto; }
  .instead { padding-inline: var(--space-edge) var(--end); }
  .list { display: grid; align-items: start; grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--size-panel)), 1fr)); gap: var(--space-gap); padding-inline: var(--space-edge) var(--end); }
  .whole { grid-template-columns: minmax(0, 1fr); }
  .room { container-type: inline-size; margin-inline: var(--space-edge) var(--end); }
  .cards { --most: var(--outer-card, var(--size-card)); display: flex; flex-wrap: wrap; gap: var(--space-gap); }
  /* by hand: three is the fewest that still looks like many to choose from */
  .cards > :global(*) { --outer-card: min(var(--most), calc((100cqi - 2 * var(--space-gap)) / 3)); flex: none; }
  .row {
    display: flex;
    align-items: center;
    gap: var(--space-gap);
    /* What scrolls cuts off what stands out of it, so there is room for glass that lifts or is pulled at. It takes no space. */
    margin-block: calc(-1 * var(--space-gap));
    padding-block: var(--space-gap);
    padding-inline: var(--space-edge) var(--end);
    scroll-padding-inline: var(--space-edge) var(--end);
    /* It comes to rest with a card at its start, never halfway through one, or at its end. */
    scroll-snap-type: x mandatory;
    overflow-x: auto;
    /* A row moves sideways only. Left to itself the other way becomes `auto` too, and what reaches below a card, like its glass under a pointer, then lets the wheel move the row instead of the page. */
    overflow-y: hidden;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
  }
  .row > :global(*) { flex: none; scroll-snap-align: start; }
</style>
