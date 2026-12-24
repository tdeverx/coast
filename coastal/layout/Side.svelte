<!--
  The right side of the screen. No box of its own: it stands on the blur layer.
  Its content scrolls under the blur at both ends, right to the edge. A header and a foot stay put over all of it.
  A page can take the place of the content. The header stays as it is, and what is behind it too.
-->
<script module lang="ts">
  import type { Snippet } from 'svelte';
  /** What opens in a side, like its settings. */
  export type SidePage = {
    id: string;
    title: string;
    /** Where the whole of it is. The title, the first thing in it, leads there. */
    href?: string;
    /** Made when it opens and gone when it is out of sight. Hears whether it is still the one that counts. */
    content: Snippet<[here: boolean]>;
  };
</script>
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import Link from '../elements/Link.svelte';
  import Text from '../elements/Text.svelte';
  import Swap from '../materials/Swap.svelte';
  import Plane from '../materials/Plane.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { useAside } from './aside.svelte';
  import Edge from './Edge.svelte';
  let { open, onclose, label, header, foot, footed = true, covered = false, page, children }: {
    open: boolean;
    /** Someone wants it closed: a press outside it, a swipe back to the side, or a screen reader. It has no button for that in sight. */
    onclose: () => void;
    label: string;
    /** Stays put along the top, and may take the whole side. It places itself. */
    header?: Snippet;
    /** Stays put in the middle of the foot, on the blur, like a button that goes back to somewhere. */
    foot?: Snippet;
    /** Brings the foot in, and out again. */
    footed?: boolean;
    /** The header has the whole side, so the content steps out of sight and out of reach. */
    covered?: boolean;
    /** Takes the place of the content, under the same header. The content stays where it was, for when it is taken away again. */
    page?: SidePage;
    children: Snippet;
  } = $props();
  const { slide, focus, page: under, swipe } = useMotion(), aside = useAside();
  let element = $state<HTMLElement>(), before = untrack(() => open);
  // What opened it may go away with that. Then whoever is at the keyboard goes on in here.
  $effect(() => {
    if (open === before) return;
    before = open;
    if (open) void tick().then(() => { const at = document.activeElement; if (open && (!at || at === document.body || at.closest('[inert]'))) element?.focus({ preventScroll: true }); });
  });
  /** Whoever closes the side or its page from in it, or with a button that leaves along with it, goes back to what opened it. */
  function givesBack(there: () => unknown) {
    let returns: HTMLElement | undefined;
    $effect.pre(() => {
      if (there()) return void (returns = untrack(() => document.activeElement as HTMLElement | null) ?? undefined);
      if (returns) void tick().then(() => { const at = document.activeElement; if (!there() && (!at || at === document.body || at === element || at.closest('[inert]'))) returns?.focus({ preventScroll: true }); });
    });
  }
  givesBack(() => open);
  givesBack(() => page?.id);
</script>

<!-- Takes every press beside it, so that only closes and presses nothing. For a screen reader there is a button in it instead. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
{#if open}<div class="outside" onclick={onclose}></div>{/if}
<aside aria-label={label} tabindex="-1" bind:this={element}>
  <div class="body" inert={!open} {@attach slide(() => open && 1 - aside.held, 'push', { rows: true })} {@attach swipe((share) => { aside.held = share; }, onclose)}>
    <!-- Not in sight and no stop for Tab, which has Escape. -->
    <button type="button" class="close" tabindex="-1" onclick={onclose}>Close {label}</button>
    <Plane past>
      <!-- Goes out of focus as a whole while the header has the side. In it a page slides over the content. -->
      <div class="all" inert={covered} {@attach focus(() => !covered)}>
        <!-- svelte-ignore a11y_no_noninteractive_tabindex (it scrolls, so the keyboard has to reach it) -->
        <div class="column" role="group" aria-label={label} tabindex="0" inert={!!page} {@attach under(() => (page ? -1 : 0))}>{@render children()}</div>
        <Swap id={page?.id} what={page} by="push">{#snippet children(page, here)}
          <!-- svelte-ignore a11y_no_noninteractive_tabindex (the same) -->
          <div class="column page" role="region" aria-label={page.title} tabindex="0">
            <div class="title" data-arrives>{#if page.href}<h2><Link role="title" label={page.title} href={page.href} /></h2>{:else}<Text as="h2" role="title">{page.title}</Text>{/if}</div>
            {@render page.content(here && !covered)}
          </div>
        {/snippet}</Swap>
      </div>
    </Plane>
    <!-- Outside the plane, or they would not see what scrolls on it. -->
    <Edge at="top" falloff="left" />
    <Edge at="bottom" falloff="left" />
    {#if header}<Plane>{@render header()}</Plane>{/if}
    {#if foot}<Plane><div class="foot" inert={!footed || covered} {@attach slide(() => footed && !covered, 'push')}>{@render foot()}</div></Plane>{/if}
  </div>
</aside>

<style>
  .outside { position: absolute; inset: 0; pointer-events: auto; }
  aside { position: absolute; inset: 0 0 0 auto; width: min(100vw, var(--width-side)); outline: none; }
  .close { position: absolute; opacity: 0; pointer-events: none; }
  .body {
    position: absolute;
    inset: 0;
    visibility: hidden;
    /* All of it is the side, so a press between two things in it is not one outside. Up and down is for scrolling, sideways for the finger that takes it away. */
    pointer-events: auto;
    touch-action: pan-y;
    /* As far as the blur behind it goes, so the two move as one. */
    translate: calc(var(--reach-side) + var(--space-section));
  }
  .foot { position: absolute; inset: auto 0 var(--space-edge); display: grid; justify-items: center; visibility: hidden; translate: 0 var(--reach-blur); }
  .all { position: absolute; inset: 0; opacity: 0; visibility: hidden; }
  .column {
    position: absolute;
    /* The sheet goes on past the screen, and so does the column, up and down. */
    inset: 0 var(--space-section);
    /* It starts and ends where the blurs do, and scrolls under them until it is out of sight. */
    padding-block: calc(var(--reach-blur) + var(--space-section));
    scroll-padding-block: calc(var(--reach-blur) + var(--space-section));
    overflow: hidden auto;
    touch-action: pan-y;
    overscroll-behavior: contain;
    scrollbar-width: none;
    pointer-events: auto;
    opacity: 0;
    visibility: hidden;
  }
  /* It is the `Swap` round it that comes and goes. */
  .page { opacity: 1; visibility: inherit; }
  .title { margin-block-end: var(--space-gap); }
  h2 { margin: 0; font: inherit; }
  /* A section runs past the margins by itself, as it does on the page. */
  .column > :global(:not(section)) { margin-inline: var(--space-edge); }
</style>
