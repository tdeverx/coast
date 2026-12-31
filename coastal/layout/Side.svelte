<!--
  The right side of the screen. No box of its own: it stands on the blur layer.
  Its content scrolls under the blur at both ends, right to the edge. A header, a foot and what is in its corner stay put over all of it.
  A page can take the place of the content, and something deeper can slide over both. The header stays as it is, and what is behind it too.
-->
<script module lang="ts">
  import type { Snippet } from 'svelte';
  import type { Face } from '../elements/note';
  /** What opens in a side, like its settings. */
  export type SidePage = {
    id: string;
    title: string;
    /** Where the whole of it is. The title, the first thing in it, leads there. */
    href?: string;
    /** What is in it says itself what it is about, like a `Profile`, so no title stands over it. */
    named?: boolean;
    /** What it is about, as a picture in the corner behind it. See `Scene`. */
    art?: string;
    /** Who it is about: their pictures go over from the row it came out of to where the page shows them, and back. */
    faces?: Face[];
    /** The `id` of the note in the content that it came out of. Its picture and its faces are the ones that go over. */
    from?: string;
    /** Made when it opens and gone when it is out of sight. Hears whether it is still the one that counts, and which page it is: one that leaves goes on showing what it was. */
    content: Snippet<[here: boolean, page: SidePage]>;
  };
</script>
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Button from '../elements/Button.svelte';
  import Link from '../elements/Link.svelte';
  import Text from '../elements/Text.svelte';
  import Fade from '../materials/Fade.svelte';
  import { runsOutBlurred } from '../materials/materials';
  import Swap from '../materials/Swap.svelte';
  import Plane from '../materials/Plane.svelte';
  import { useLink, useMotion } from '../materials/linked.svelte';
  import { useAside } from './aside.svelte';
  import { provideSided } from './sided';
  import { resized } from '../materials/resized';
  import Edge from './Edge.svelte';
  import Goes from './Goes.svelte';
  import { handKeys } from './keyboard';
  import Scene from './Scene.svelte';
  import { steady } from './steady';
  let { open, onclose, label, header, preview, foot, footed = true, corner, start, started = true, back, covered = false, page, deeper, over: on, children }: {
    open: boolean;
    /** Someone wants it closed: a press outside it, a swipe back to the side, or a screen reader. The button for it is one of those `beside` the pill. Without this it stays, and what is beside it can be used meanwhile. */
    onclose?: () => void;
    label: string;
    /** Stays put along the top, and may take the whole side. It places itself. */
    header?: Snippet;
    /** Part of the header: stays put under it, comes and goes in focus, and the content runs out behind it. What the content is about, or changes. */
    preview?: Snippet;
    /** Stays put in the middle of the foot, on the blur, like a button that leads further down. */
    foot?: Snippet;
    /** Brings the foot in, and out again. */
    footed?: boolean;
    /** Stays put in the right-hand corner of the foot, whatever the content is and also while the header has the whole side, like the button for settings. */
    corner?: Snippet;
    /** In the left-hand corner of the foot while there is no `back`, for something that only belongs to the content itself. */
    start?: Snippet;
    /** Brings that in, and out again. */
    started?: boolean;
    /** The way out of a page, in the left-hand corner of the foot. For a page whose button is out of sight by then. */
    back?: () => void;
    /** The header has the whole side, so the content steps out of sight and out of reach. */
    covered?: boolean;
    /** Takes the place of the content, in and out of focus, under the same header. The content stays where it was, for when it is taken away again. */
    page?: SidePage;
    /** One level further in, over the content or the page, which waits under it. Another `id` is further in again, and one it came past goes back. */
    deeper?: SidePage;
    /** Over what scrolls and under the header and the foot: the `Edge` that a `Caption` stands on, where the side is over the page. */
    over?: Snippet;
    children: Snippet;
  } = $props();
  const { slide, focus, follow, page: under, swipe } = useMotion(), aside = useAside(), link = useLink();
  provideSided();
  const runs = $derived(Number(!runsOutBlurred()));
  let element = $state<HTMLElement>(), before = untrack(() => open);
  $effect(() => { const over = open && !!onclose; aside.over = over; if (over) aside.near = true; return () => { aside.over = false; }; });
  $effect(() => () => { aside.near = aside.there = false; });
  // What opened it may go away with that. Then whoever is at the keyboard goes on in here.
  $effect(() => {
    if (open === before) return;
    before = open;
    if (open) handKeys(() => element, () => open);
  });
  // The line that leads further in steps out of reach along with its page.
  $effect(() => { if (deeper?.id) handKeys(() => element, () => open); });
  /** How high the preview is. The content starts under it, and has the whole height again once it goes. */
  let high = $state(0);
  const stands = $derived(preview ? high : 0);
  const measure: Attachment<HTMLElement> = (node) => resized(() => { high = node.offsetHeight; }, node);
  /** Whoever closes the side or its page from in it, or with a button that leaves along with it, goes back to what opened it. */
  function givesBack(there: () => unknown) {
    let returns: HTMLElement | undefined;
    $effect.pre(() => {
      if (there()) return void (returns = untrack(() => document.activeElement as HTMLElement | null) ?? undefined);
      if (returns) handKeys(() => (returns?.isConnected ? returns : element), () => !there(), () => element);
    });
  }
  /** The page whose picture and people are over there, or on their way there or back. */
  let over = $state.raw<SidePage>();
  $effect.pre(() => { const next = page; untrack(() => { if (next?.art || next?.faces) over = next.id === over?.id ? { ...next, faces: over.faces?.filter(({ name }) => next.faces?.some((face) => face.name === name)) } : next; }); });
  const away = $derived(open && !!over && page?.id === over.id);
  const isBack = () => { if (!away) over = undefined; };
  /** In that row, and not in what is just leaving it. */
  const inRow = (what: string) => (over?.from ? [...element?.querySelectorAll<HTMLElement>(`[data-row="${CSS.escape(over.from)}"]:not(:has([data-connected="true"])) ${what}`) ?? []].find((one) => !one.closest('.slot[inert]')) : undefined);
  // Whoever the row no longer shows has nowhere to go back to, and leaves with the page.
  $effect(() => { if (!away && untrack(() => over)) void tick().then(() => { if (over?.faces && !away) over = { ...over, faces: over.faces.filter(({ name }) => inRow(who(name))) }; }); });
  const who = (name: string) => `.avatar[data-who="${CSS.escape(name)}"]`;
  const onPage = (name: string) => (over ? element?.querySelector<HTMLElement>(`[data-page="${CSS.escape(over.id)}"] ${who(name)}`) : undefined);
  givesBack(() => open);
  givesBack(() => page?.id);
  givesBack(() => deeper?.id);
  /** The page that waits under something deeper. One that comes along with that is made once what was there is out of sight: made on the way, it would stand there in full until the end. */
  let below = $state.raw(untrack(() => page)), lies = $state(false);
  $effect.pre(() => { const next = page, on = !!deeper, may = lies; untrack(() => { if (!on) lies = false; if (!on || may || next?.id === below?.id) below = next; }); });
  let first = $state<HTMLElement>();
  /** Glides the content to its top, or to where the `Arrives` of that name stands right under the header. A hand on it stops that. */
  export function glide(to?: string) {
    const column = first;
    if (!column) return;
    link.glideTo(column, () => {
      const node = to && column.querySelector<HTMLElement>(`[data-part="${CSS.escape(to)}"]`);
      return node ? Math.max(0, Math.min(column.scrollHeight - column.clientHeight, node.getBoundingClientRect().top - column.getBoundingClientRect().top + column.scrollTop - parseFloat(getComputedStyle(column).paddingTop))) : 0;
    }, undefined, true);
  }
  /** A row of cards runs on over what is beside the side. A press there that is not on a card is one outside. */
  const press = (event: MouseEvent) => { steady(link, event); if (onclose && element && event.clientX < element.getBoundingClientRect().left && !(event.target as Element).closest('a, button')) onclose(); };
</script>

{#snippet column(page: SidePage, here: boolean)}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (it scrolls, so the keyboard has to reach it, and Escape closes the side) -->
  <div class="column page" onclick={press} data-page={page.id} role="region" aria-label={page.title} tabindex="0">
    {#if !page.named}<div class="title" data-arrives>{#if page.href}<h2><Link role="title" label={page.title} href={page.href} /></h2>{:else}<Text as="h2" role="title">{page.title}</Text>{/if}</div>{/if}
    {@render page.content(here && !covered, page)}
  </div>
{/snippet}

<!-- Takes every press beside it, so that only closes and presses nothing. For a screen reader there is a button in it instead. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
{#if open && onclose}<div class="outside" onclick={onclose}></div>{/if}
<aside aria-label={label} tabindex="-1" bind:this={element}>
  <div class="body" inert={!open} {@attach slide(() => open && 1 - aside.held, 'push', { rows: true, came: () => { aside.there = aside.near; }, gone: () => { aside.near = aside.there = false; } })} {@attach onclose && swipe((share) => { aside.held = share; }, () => onclose())} {@attach follow('--stands', () => stands)}>
    <!-- Not in sight and no stop for Tab, which has Escape. It is here too, since the one in sight stands in another layer. -->
    {#if onclose}<button type="button" class="close" tabindex="-1" onclick={onclose}>Close {label}</button>{/if}
    {#if over?.art}{#key over.id}<Scene art={over.art} out={away} from={() => inRow('.art')} onback={isBack} />{/key}{/if}
    <!-- Under a preview it always fades: a blur would leave what is behind it to be seen round it. -->
    <Plane past><div class="wide"><Fade edge="top" late past much={stands ? 1 : runs}><Fade edge="bottom" late past much={runs}>
      <!-- Goes out of focus as a whole while the header has the side. What a button of the frame opens takes the place of the content the same way, and what is deeper slides over both. -->
      <div class="all" inert={covered} {@attach focus(() => !covered)}>
        <div class="level" inert={!!deeper} {@attach under(() => (deeper ? -1 : 0), undefined, undefined, () => { if (deeper) lies = true; })}>
          <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (it scrolls, so the keyboard has to reach it, and Escape closes the side) -->
          <div class="column first" bind:this={first} onclick={press} role="group" aria-label={label} tabindex="0" inert={!!below} {@attach focus(() => !below)}>{@render children()}</div>
          <Swap id={below?.id} what={below}>{#snippet children(page, here)}{@render column(page, here && !deeper)}{/snippet}</Swap>
        </div>
        <Swap id={deeper?.id} what={deeper} by="push">{#snippet children(page, here)}{@render column(page, here)}{/snippet}</Swap>
      </div>
    </Fade></Fade></div></Plane>
    <!-- Outside the plane, or they would not see what scrolls on it. -->
    {#if !runs}<Edge at="top" falloff="left" /><Edge at="bottom" falloff="left" />{/if}
    {@render on?.()}
    <Plane><div class="preview" inert={!preview || covered} {@attach focus(() => !!preview && !covered)} {@attach measure}><Swap fit="high" id={preview ? 'preview' : undefined} what={preview}>{#snippet children(shown)}{@render shown()}{/snippet}</Swap></div></Plane>
    {#if header}<Plane>{@render header()}</Plane>{/if}
    {#if foot}<Plane><div class="foot" inert={!footed || covered} {@attach slide(() => footed && !covered, 'push')}>{@render foot()}</div></Plane>{/if}
    <Plane><div class="back" inert={!back || covered} {@attach slide(() => !!back && !covered, 'push')}><Button bare icon="left" label="Back" onclick={() => back?.()} /></div></Plane>
    {#if start}<Plane><div class="back" inert={!!back || !started || covered} {@attach slide(() => !back && started && !covered, 'push')}>{@render start()}</div></Plane>{/if}
    {#if corner}<Plane><div class="corner">{@render corner()}</div></Plane>{/if}
    <!-- Whoever is in front in the row is in front on the way. -->
    {#if over?.faces}{#each over.faces.toReversed() as face (`${over.id} ${face.name}`)}<Goes {face} hides out={away} from={() => inRow(who(face.name))} to={() => onPage(face.name)} onback={isBack} />{/each}{/if}
  </div>
</aside>

<style>
  .outside { position: absolute; inset: 0; pointer-events: auto; }
  aside { position: absolute; inset: 0 0 0 auto; width: min(100vw, var(--width-side)); outline: none; }
  .close { position: absolute; opacity: 0; pointer-events: none; }
  .body {
    --stands: 0px;
    /* Under a low preview, like a search, it starts a gap further down than where that ends. */
    --runs: max(var(--space-edge), calc(var(--reach-blur) - var(--stands) + min(var(--space-gap), var(--stands))));
    position: absolute;
    inset: 0;
    visibility: hidden;
    /* All of it is the side, so a press between two things in it is not one outside. Up and down is for scrolling, sideways for the finger that takes it away. */
    pointer-events: auto;
    touch-action: pan-y;
    /* As far as the blur behind it goes, so the two move as one. */
    translate: calc(var(--reach-side) + var(--space-section));
  }
  /* On one line. */
  .foot, .corner, .back { bottom: var(--space-edge); }
  .corner { position: absolute; right: var(--space-edge); }
  .back { position: absolute; left: var(--space-edge); visibility: hidden; translate: 0 var(--reach-blur); }
  .foot { position: absolute; inset-inline: 0; display: grid; justify-items: center; visibility: hidden; translate: 0 var(--reach-blur); }
  .preview { position: absolute; inset: var(--reach-blur) var(--space-edge) auto; visibility: hidden; }
  /* As far to the side as the blur behind it runs out, for the rows that go on there. */
  /* It starts where a preview ends, and what scrolls runs out in the gap under that. */
  .wide { position: absolute; inset: calc(min(var(--reach-blur), var(--stands)) + var(--stands)) 0 0 calc(-1 * var(--reach-blur)); pointer-events: none; }
  .wide > :global(.fade) { --last: var(--runs); }
  .all, .level { position: absolute; inset: 0; opacity: 0; visibility: hidden; }
  .all { inset: 0 0 0 var(--reach-blur); }
  .column {
    position: absolute;
    /* The sheet goes on past the screen, and so does the column, up and down. */
    inset: 0 var(--space-section);
    /* It starts and ends where the blurs do, and scrolls under them until it is out of sight. */
    padding-block: calc(var(--runs) + var(--space-section)) calc(var(--reach-blur) + var(--space-section));
    scroll-padding-block: calc(var(--runs) + var(--space-section)) calc(var(--reach-blur) + var(--space-section));
    overflow: hidden auto;
    touch-action: pan-y;
    overscroll-behavior: contain;
    scrollbar-width: none;
    pointer-events: auto;
    opacity: 0;
    visibility: hidden;
  }
  /* What joins at its top, or is made on the way down, moves nothing by itself: a glide on its way would take that for a hand. */
  .first { overflow-anchor: none; }
  /* It is the `Swap` round it that comes and goes. */
  .page { opacity: 1; visibility: inherit; }
  .title { margin-block-end: var(--space-gap); }
  h2 { margin: 0; font: inherit; }
  /* A section runs past the margins by itself, as it does on the page. */
  .column > :global(:not(section)) { margin-inline: var(--space-edge); }
  .column > :global(.swap) { width: auto; }
  /* A row of cards in here is three controls high, so there is more than one to see in this little room. */
  .column { --outer-card: var(--size-dial); }
  /* A `Rail` stands beside a page, and never in here. */
  .column > :global(section) { --clear: 0px; margin-block: var(--space-gap); }
  /* What scrolls cuts off what is outside of it. So with rows in it, it reaches as far as the blur behind the side does, and they run out along with that. On a phone the screen ends there. */
  .column:has(> :global(section), :global([data-runs])) { --lead: clamp(0px, (100vw - var(--width-side)) * 1000, var(--reach-blur)); left: calc(var(--space-section) - var(--lead)); padding-inline-start: var(--lead); }
</style>
