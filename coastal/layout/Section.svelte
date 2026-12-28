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
  import { MediaQuery } from 'svelte/reactivity';
  import Button from '../elements/Button.svelte';
  import Text from '../elements/Text.svelte';
  import Link from '../elements/Link.svelte';
  import Stack from './Stack.svelte';
  import { useAside } from './aside.svelte';
  import { provideRow } from './row.svelte';
  import { useSided } from './sided';
  import Fade from '../materials/Fade.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { runsOutBlurred } from '../materials/materials';
  import Swap from '../materials/Swap.svelte';
  import { pointed } from '../materials/pointed';
  import { nearScreen } from '../materials/near';
  import { resized } from '../materials/resized';
  import { onward, restsOf } from '../materials/rests';
  import { together } from '../materials/together';
  const side = useAside(), { share, scroll } = useMotion();
  const sided = useSided();
  provideRow();
  let { title, href, list = false, shown = '', at = 0, end, alone = false, aside = false, says, steps = false, size = 'normal', mark, foot = false, high = 1, instead, onnear, onend, children: content }: {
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
    /** The title drawn in another way, with what the row is there for in it: a cover, faces, a `Cutout`. `title` is still what a screen reader says. */
    says?: Snippet;
    /** Two arrows at the end of the title that go on by as much as is in view. They are there while the row is pointed at or has the keyboard, and never for a finger, which does it itself. */
    steps?: boolean;
    /** How high its cards are. `large` is as high as a panel, as a large card is. With `list="cards"` they are as large in a `Side` as they are on a page. */
    size?: 'normal' | 'large';
    /** A small number after the title, to speak of it by, and its first one is where a link can go. Only for trying things out. */
    mark?: string;
    /** What is in it stands on one line at its foot, for things that are not as high as each other. */
    foot?: boolean;
    /** How many lines a row has under each other. Two are together as high as one card. Four are for cards that are lines. A `Rank` that `spans` takes all of them. */
    high?: 1 | 2 | 4;
    /** Stands in its place while there is nothing in it: a `Waiting`, or an `Empty` that says why. Another snippet is another thing, so it comes into focus as the one before goes. */
    instead?: Snippet;
    /** It is about to be on the screen, said once. The moment to ask for what is in it, with a `Waiting` in its place until then. */
    onnear?: () => void;
    /** Its end comes near, so what is still to come can be asked for. Without it while that is on its way, and it is asked again after. */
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

  /** Whether there is more to see on either side. */
  let row = $state<HTMLElement>(), before = $state(false), after = $state(false), stop = () => {};
  const ends: Attachment<HTMLElement> = (node) => {
    row = node;
    if (!untrack(() => steps)) return;
    const read = () => {
      before = node.scrollLeft > 1; after = node.scrollLeft < node.scrollWidth - node.clientWidth - 1; // by hand: less than one px is a rounding
    };
    const off = resized(read, node);
    node.addEventListener('scroll', read, { passive: true });
    return () => { off(); stop(); node.removeEventListener('scroll', read); };
  };
  // The arrows are glass over the page, so they only come for someone who is at the row.
  const finger = new MediaQuery('hover: none');
  let over = $state(false), keyed = $state(false);
  const along = $derived(steps && !finger.current && (before || after) && (over || keyed));
  const attend: Attachment<HTMLElement> = (node) => {
    if (!untrack(() => steps)) return;
    const past = pointed(node, (is) => { over = is; }), off = new AbortController(), { signal } = off;
    node.addEventListener('focusin', (event) => { keyed = (event.target as Element).matches(':focus-visible'); }, { signal });
    // The browser also says this while what has the keyboard is taken off the page, and nothing may change just then.
    node.addEventListener('focusout', (event) => { if (!node.contains(event.relatedTarget as Node | null)) queueMicrotask(() => { if (!signal.aborted && !node.contains(document.activeElement)) keyed = false; }); }, { signal });
    return () => { past(); off.abort(); };
  };
  const move = (to: number) => { stop(); if (row && Math.abs(to - row.scrollLeft) >= 1) stop = scroll(row, to - row.scrollLeft, () => {}); }; // by hand: the same
  const turn = (way: number) => { if (row) move(onward(restsOf(row), row.scrollLeft, row.scrollLeft + way * (row.clientWidth - parseFloat(getComputedStyle(row).scrollPaddingLeft) * 2))); }; // by hand: without both its sides
  /** Brings the one at this place into view, counted from 0. */
  export const show = (at: number) => {
    const one = row?.children[at]?.getBoundingClientRect(), box = row?.getBoundingClientRect();
    if (!row || !one || !box) return;
    if (one.left < box.left || one.right > box.right) move(onward(restsOf(row), row.scrollLeft, row.scrollLeft + one.left - box.left));
  };
  /** Cards of one shape fill the width: as many as come closest to their usual size, all a little smaller or larger. */
  const fit = (cards: boolean): Attachment<HTMLElement> => (node) => {
    if (!cards) return;
    // by hand: large ones are never small to fit one more in
    const fewer = size === 'large' ? 0.4 : 0;
    let times = 1;
    // Their usual size where this stands: smaller in a `Side`, unless they are what it is there for.
    const base = (size !== 'large' && node.parentElement && getComputedStyle(node.parentElement).getPropertyValue('--outer-card').trim()) || 'var(--size-card)';
    const fill = () => {
      // As it is laid out, not as it is drawn: a card may still be growing into place.
      const first = node.firstElementChild, one = first ? parseFloat(getComputedStyle(first).width) : 0;
      if (!one) return;
      const { paddingInlineStart, paddingInlineEnd, columnGap } = getComputedStyle(node), gap = parseFloat(columnGap), usual = one / times;
      const room = node.clientWidth - parseFloat(paddingInlineStart) - parseFloat(paddingInlineEnd) + gap;
      const next = Math.floor((1000 * (room / Math.max(1, Math.round(room / (usual + gap) - fewer)) - gap)) / usual) / 1000;
      if (Math.abs(next - times) > 0.001) node.style.setProperty('--outer-card', `calc(${(times = next)} * ${base})`);
    };
    // Right away, not only once it is watched: whoever comes back to a place further down needs all of its height at once.
    fill();
    return resized(fill, node);
  };
  const first: Attachment<HTMLElement> = (node) => {
    if (!untrack(() => onnear)) return;
    const stop = nearScreen(node, (near) => { if (near) { stop(); onnear?.(); } });
    return stop;
  };
  /** What stands behind all of it. */
  const last = (tell: () => void): Attachment<HTMLElement> => (node) => nearScreen(node, (near) => { if (near) tell(); });
</script>

{#snippet marked()}{#if mark}<Text role="small" quiet counts>{mark}</Text>{/if}{/snippet}
{#snippet across(shown: string)}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (the row scrolls, so the keyboard has to reach it) -->
  <div class="row" class:foot data-tall={size} data-high={high} role="group" aria-label={title} tabindex="0" onscroll={(event) => { if (sided) gone = event.currentTarget.scrollLeft > 0; }} {@attach start} {@attach ends}>{@render content(shown)}{#if onend}<i {@attach last(onend)}></i>{/if}</div>
{/snippet}

<section id={mark?.split(',')[0]} class:railed={side.rail} aria-label={title} {@attach first} {@attach attend} {@attach share('--beside', () => aside, 'push')}>
  <div class="title" class:over={list === 'whole'}>{#if end && alone}{:else if says}<h2 aria-label={title}><span class="says">{@render says()}{@render marked()}</span></h2>{:else if href}<h2><Link role="title" label={title} {href} /></h2>{:else}<Text as="h2" role="title">{title}</Text>{/if}{#if !says}{@render marked()}{/if}{#if end}<div class="end">{@render end()}</div>{/if}{#if steps && !finger.current}<div class="steps"><Swap id="steps" what={along || undefined}>{#snippet children()}<Stack across><Button bare icon="left" label={`Back in ${title}`} disabled={!before} onclick={() => turn(-1)} /><Button bare icon="right" label={`On in ${title}`} disabled={!after} onclick={() => turn(1)} /></Stack>{/snippet}</Swap></div>{/if}</div>
  <Swap id={instead ? idOf(instead) : `content ${shown}`} what={{ instead, shown }}>{#snippet children(now)}
  {#if now.instead}<div class="instead">{@render now.instead()}</div>
  {:else if list}<div class="list" class:whole={list === 'whole'} class:cards={list === 'cards'} data-cards={list === 'cards' ? '' : undefined} {@attach fit(list === 'cards')}>{@render content(now.shown)}</div>{#if onend}<i {@attach last(onend)}></i>{/if}{:else}
  {#if sided}<div class="leads"><i class="lead" {@attach reach}></i><Fade edge="left" late flows stands={lead} much={lead && gone ? 1 : 0} blurs={!!lead && gone && runsOutBlurred()}>{@render across(now.shown)}</Fade></div>{:else}{@render across(now.shown)}{/if}
  {/if}{/snippet}</Swap>
</section>

<style>
  /* It ends clear of a `Rail`, where there is one. A row goes on under it. */
  section { scroll-margin-block-start: calc(var(--space-edge) + var(--size-control) + var(--space-gap)); --beside: 0; --clear: 0px; --end: calc(var(--space-edge) + var(--clear) + var(--beside) * clamp(0px, (100vw - 2 * var(--width-side)) * 1000, var(--width-side) - var(--clear))); display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-gap); }
  .railed { --clear: calc(var(--space-edge) + var(--size-control)); }
  h2 { margin: 0; font: inherit; }
  .title { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-gap); padding-inline: var(--space-edge) var(--end); }
  /* What is as wide as the page may go on under it, so it stands over that and lets every press past. */
  .over { position: relative; pointer-events: none; }
  .end { min-width: 0; max-width: 100%; pointer-events: auto; }
  /* As high as a control whatever is in it, so the title of every row stands on the same line. A cover in it is small, so its corner is too. */
  .says { --outer-corner: var(--space-nest); display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-nest); }
  .steps { min-height: var(--size-control); margin-inline-start: auto; pointer-events: auto; }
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
    isolation: isolate;
    /* A row moves sideways only. Left to itself the other way becomes `auto` too, and what reaches below a card, like its glass under a pointer, then lets the wheel move the row instead of the page. */
    overflow-y: hidden;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
  }
  .foot { align-items: end; }
  [data-tall='large'] { --outer-card: var(--size-panel); }
  [data-high='2'], [data-high='4'] { display: grid; grid-auto-flow: column; grid-auto-columns: max-content; justify-content: start; }
  [data-high='2'] { --outer-card: calc((var(--size-card) - var(--space-gap)) / 2); grid-template-rows: repeat(2, auto); }
  [data-high='2'][data-tall='large'] { --outer-card: calc((var(--size-panel) - var(--space-gap)) / 2); }
  .row > :global([data-spans]) { --outer-card: var(--size-card); }
  [data-tall='large'] > :global([data-spans]) { --outer-card: var(--size-panel); }
  [data-high='4'] { grid-template-rows: repeat(4, auto); row-gap: var(--space-tight); }
  /* The one that opens lies over its neighbours on both sides, until it has closed again. by hand: only that a little open counts as open */
  .row > :global(*) { flex: none; scroll-snap-align: start; z-index: calc(var(--near, 0) * 100); }
  /* What only watches for the end takes no room and stops nothing. */
  .row > i { width: 0; margin-inline-start: calc(-1 * var(--space-gap)); scroll-snap-align: none; }
  /* In a side it goes on past that, and what runs out takes the room for the glass along. */
  .leads { position: relative; min-width: 0; margin-block: calc(-1 * var(--space-gap)); margin-inline-start: calc(-1 * var(--lead, 0px)); }
  .leads .row { margin-block: 0; }
  .lead { position: absolute; width: var(--lead, 0px); height: 0; }
</style>
