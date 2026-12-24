<!--
  The right side of the screen. No box of its own: it stands on the blur layer.
  Its content scrolls under the blur at both ends, right to the edge. A header and a foot stay put over all of it.
  A page can take the place of the content, with its title and the way back in place of the header.
-->
<script module lang="ts">
  import type { Snippet } from 'svelte';
  /** What opens in a side, like its settings. */
  export type SidePage = {
    id: string;
    title: string;
    /** Where the whole of it is. The title leads there. */
    href?: string;
    /** Made when it opens and gone when it is out of sight. Hears whether it is still the one that counts. */
    content: Snippet<[here: boolean]>;
  };
</script>
<script lang="ts">
  import { tick } from 'svelte';
  import Button from '../elements/Button.svelte';
  import Link from '../elements/Link.svelte';
  import Text from '../elements/Text.svelte';
  import Swap from '../materials/Swap.svelte';
  import Bar from './Bar.svelte';
  import Shade from '../materials/Shade.svelte';
  import Plane from '../materials/Plane.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Edge from './Edge.svelte';
  let { open, label, header, foot, footed = true, covered = false, page, leave = 0, onback, children }: {
    open: boolean;
    label: string;
    /** Stays put along the top, and may take the whole side. It places itself. */
    header?: Snippet;
    /** Stays put in the middle of the foot, on the blur, like a button that goes back to somewhere. */
    foot?: Snippet;
    /** Brings the foot in, and out again. */
    footed?: boolean;
    /** The header has the whole side, so the content steps out of sight and out of reach. */
    covered?: boolean;
    /** Takes the place of the content and the header. The content stays where it was, for the way back. */
    page?: SidePage;
    /** Room on the right of the title of a page, in px, for what stands there in another layer. */
    leave?: number;
    /** The way back from a page was pressed: take `page` away. */
    onback?: () => void;
    children: Snippet;
  } = $props();
  const { slide, fade } = useMotion();
  let column = $state<HTMLElement>();
  async function back() {
    onback?.();
    await tick();
    // The button that was pressed is gone, so the keyboard goes on in what it led back to.
    column?.focus({ preventScroll: true });
  }
</script>

<aside aria-label={label}>
  <div class="body" inert={!open} {@attach slide(() => open, 'push')}>
    <Plane past>
      <!-- A page has words in places the blur leaves light, like its left side on a phone. -->
      <div class="ground" {@attach fade(() => !!page)}><Shade edge="right" soon /></div>
      <!-- svelte-ignore a11y_no_noninteractive_tabindex (it scrolls, so the keyboard has to reach it) -->
      <div class="column" role="group" aria-label={label} tabindex="0" bind:this={column} inert={covered || !!page} {@attach fade(() => !covered && !page)}>{@render children()}</div>
      <Swap id={page?.id} what={page} by="fade">{#snippet children(page, here)}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex (the same) -->
        <div class="column page" role="region" aria-label={page.title} tabindex="0">{@render page.content(here)}</div>
      {/snippet}</Swap>
    </Plane>
    <!-- Outside the plane, or they would not see what scrolls on it. -->
    <Edge at="top" falloff="left" />
    <Edge at="bottom" falloff="left" />
    {#if header}<Plane><div class="header" inert={!!page} {@attach fade(() => !page)}>{@render header()}</div></Plane>{/if}
    <Plane><Bar shown={!!page} {leave}>{#snippet start()}
      <div class="title"><Button bare icon="left" label="Back" onclick={back} /><Swap id={page?.id} what={page}>{#snippet children(page)}<div class="name">{#if page.href}<h2><Link role="title" label={page.title} href={page.href} /></h2>{:else}<Text as="h2" role="title">{page.title}</Text>{/if}</div>{/snippet}</Swap></div>
    {/snippet}</Bar></Plane>
    {#if foot}<Plane><div class="foot" inert={!footed || covered} {@attach slide(() => footed && !covered, 'push')}>{@render foot()}</div></Plane>{/if}
  </div>
</aside>

<style>
  aside { position: absolute; inset: 0 0 0 auto; width: min(100vw, var(--width-side)); }
  .body {
    position: absolute;
    inset: 0;
    visibility: hidden;
    /* As far as the blur behind it goes, so the two move as one. */
    translate: calc(var(--reach-side) + var(--space-section));
  }
  .foot { position: absolute; inset: auto 0 var(--space-edge); display: grid; justify-items: center; visibility: hidden; translate: 0 var(--reach-blur); }
  /* It starts beside the side, by as much as a blur reaches. */
  .ground { position: absolute; inset: 0 0 0 calc(var(--space-section) - var(--reach-blur)); opacity: 0; visibility: hidden; }
  .column {
    position: absolute;
    /* The sheet goes on past the screen, and so does the column, up and down. */
    inset: 0 var(--space-section);
    /* It starts and ends where the blurs do, and scrolls under them until it is out of sight. */
    padding-block: calc(var(--reach-blur) + var(--space-section));
    scroll-padding-block: calc(var(--reach-blur) + var(--space-section));
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: none;
    pointer-events: auto;
    opacity: 0;
    visibility: hidden;
  }
  /* It is the `Swap` round it that comes and goes. */
  .page { opacity: 1; visibility: inherit; }
  .header { position: absolute; inset: 0; opacity: 0; visibility: hidden; }
  .title { display: flex; align-items: center; gap: var(--space-nest); min-width: 0; }
  .name { display: flex; align-items: center; height: 100%; min-width: 0; pointer-events: auto; }
  h2 { margin: 0; font: inherit; }
  /* A section runs past the margins by itself, as it does on the page. */
  .column > :global(:not(section)) { margin-inline: var(--space-edge); }
</style>
