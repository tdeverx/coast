<!-- One titled part of a page. A row runs past both edges and always settles on a card, a list fills the width in columns, and a whole one is as wide as the page. -->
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
  import { useSided } from './sided';
  import Fade from '../materials/Fade.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { runsOutBlurred } from '../materials/materials';
  import Swap from '../materials/Swap.svelte';
  import { nearScreen } from '../materials/near';
  import { resized } from '../materials/resized';
  import { together } from '../materials/together';
  const side = useAside(), { share } = useMotion();
  const sided = useSided();
  provideRow();
  let { title, href, list = false, shown = '', at = 0, end, alone = false, aside = false, instead, onend, children: content }: {
    title: string;
    /** The whole of it is there, and the title leads to it. */
    href?: string;
    /** As many columns one panel wide as fit, all in view, instead of a row that scrolls. `whole`: one column, for things that place themselves. `cards`: `Card`s of one shape, side by side across the whole width, smaller in a `Side` like every card there. */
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
    /** Its end comes near, so what is still to come can be asked for. Without it while that is on its way, and it is asked again after. For a `list`. */
    onend?: () => void;
    children: Snippet<[shown: string]>;
  } = $props();
  /** In a `Side`: how far a row goes on past it, in px, and whether something is there. Until then nothing has to run out. */
  let lead = $state(0), gone = $state(false);
  const reach: Attachment<HTMLElement> = (node) => resized(() => { lead = node.offsetWidth; }, node);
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
  /** Cards of one shape fill the width: as many as come closest to their usual size, all a little smaller or larger. */
  const fit = (cards: boolean): Attachment<HTMLElement> => (node) => {
    if (!cards) return;
    let times = 1;
    // Their usual size where this stands: smaller in a `Side`.
    const base = (node.parentElement && getComputedStyle(node.parentElement).getPropertyValue('--outer-card').trim()) || 'var(--size-card)';
    const fill = () => {
      // As it is laid out, not as it is drawn: a card may still be growing into place.
      const first = node.firstElementChild, one = first ? parseFloat(getComputedStyle(first).width) : 0;
      if (!one) return;
      const { paddingInlineStart, paddingInlineEnd, columnGap } = getComputedStyle(node), gap = parseFloat(columnGap), usual = one / times;
      const room = node.clientWidth - parseFloat(paddingInlineStart) - parseFloat(paddingInlineEnd) + gap;
      const next = Math.floor((1000 * (room / Math.max(1, Math.round(room / (usual + gap))) - gap)) / usual) / 1000;
      if (Math.abs(next - times) > 0.001) node.style.setProperty('--outer-card', `calc(${(times = next)} * ${base})`);
    };
    // Right away, not only once it is watched: whoever comes back to a place further down needs all of its height at once.
    fill();
    return resized(fill, node);
  };
  /** What stands behind all of it. */
  const last = (tell: () => void): Attachment<HTMLElement> => (node) => nearScreen(node, (near) => { if (near) tell(); });
</script>

{#snippet row(shown: string)}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (the row scrolls, so the keyboard has to reach it) -->
  <div class="row" role="group" aria-label={title} tabindex="0" onscroll={(event) => { if (sided) gone = event.currentTarget.scrollLeft > 0; }} {@attach start}>{@render content(shown)}</div>
{/snippet}

<section class:railed={side.rail} aria-label={title} {@attach share('--beside', () => aside, 'push')}>
  <div class="title" class:over={list === 'whole'}>{#if end && alone}{:else if href}<h2><Link role="title" label={title} {href} /></h2>{:else}<Text as="h2" role="title">{title}</Text>{/if}{#if end}<div class="end">{@render end()}</div>{/if}</div>
  <Swap id={instead ? idOf(instead) : `content ${shown}`} what={{ instead, shown }}>{#snippet children(now)}
  {#if now.instead}<div class="instead">{@render now.instead()}</div>
  {:else if list}<div class="list" class:whole={list === 'whole'} class:cards={list === 'cards'} data-cards={list === 'cards' ? '' : undefined} {@attach fit(list === 'cards')}>{@render content(now.shown)}</div>{#if onend}<i {@attach last(onend)}></i>{/if}{:else}
  {#if sided}<div class="leads"><i class="lead" {@attach reach}></i><Fade edge="left" late flows stands={lead} much={lead && gone ? 1 : 0} blurs={!!lead && gone && runsOutBlurred()}>{@render row(now.shown)}</Fade></div>{:else}{@render row(now.shown)}{/if}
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
  .cards { display: flex; flex-wrap: wrap; }
  .whole { grid-template-columns: minmax(0, 1fr); }
  .row {
    display: flex;
    align-items: center;
    gap: var(--space-gap);
    /* What scrolls cuts off what stands out of it, so there is room for glass that lifts or is pulled at. It takes no space. */
    margin-block: calc(-1 * var(--space-gap));
    padding-block: var(--space-gap);
    padding-inline: calc(var(--space-edge) + var(--lead, 0px)) var(--end);
    scroll-padding-inline: calc(var(--space-edge) + var(--lead, 0px)) var(--end);
    /* It comes to rest with a card at its start, never halfway through one, or at its end. */
    scroll-snap-type: x mandatory;
    overflow-x: auto;
    /* A row moves sideways only. Left to itself the other way becomes `auto` too, and what reaches below a card, like its glass under a pointer, then lets the wheel move the row instead of the page. */
    overflow-y: hidden;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
  }
  /* In a side it goes on past that, and what runs out takes the room for the glass along. */
  .leads { position: relative; min-width: 0; margin-block: calc(-1 * var(--space-gap)); margin-inline-start: calc(-1 * var(--lead, 0px)); }
  .leads .row { margin-block: 0; }
  .lead { position: absolute; width: var(--lead, 0px); height: 0; }
  .row > :global(*) { flex: none; scroll-snap-align: start; }
</style>
