<!--
  The right side of the screen. No box of its own: it stands on the blur layer.
  Its content scrolls under the blur at both ends, right to the edge. A header stays put over all of it.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Plane from '../materials/Plane.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Edge from './Edge.svelte';
  let { open, label, header, covered = false, children }: {
    open: boolean;
    label: string;
    /** Stays put along the top, and may take the whole side. It places itself. */
    header?: Snippet;
    /** The header has the whole side, so the content steps out of sight and out of reach. */
    covered?: boolean;
    children: Snippet;
  } = $props();
  const { slide, fade } = useMotion();
</script>

<aside aria-label={label}>
  <div class="body" inert={!open} {@attach slide(() => open, 'push')}>
    <Plane>
      <!-- svelte-ignore a11y_no_noninteractive_tabindex (it scrolls, so the keyboard has to reach it) -->
      <div class="column" role="group" aria-label={label} tabindex="0" inert={covered} {@attach fade(() => !covered)}>{@render children()}</div>
    </Plane>
    <!-- Outside the plane, or they would not see what scrolls on it. -->
    <Edge at="top" falloff="left" />
    <Edge at="bottom" falloff="left" />
    {#if header}<Plane>{@render header()}</Plane>{/if}
  </div>
</aside>

<style>
  aside { position: absolute; inset: 0 0 0 auto; width: min(100vw, var(--width-side)); }
  .body {
    position: absolute;
    inset: 0;
    visibility: hidden;
    /* As far as the blur behind it goes, so the two move as one. */
    translate: calc(var(--reach-side) + var(--space-nest));
  }
  .column {
    position: absolute;
    inset: 0;
    /* It starts and ends where the blurs do, and scrolls under them to the edge of the screen. */
    padding-block: var(--reach-blur);
    scroll-padding-block: var(--reach-blur);
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: none;
    pointer-events: auto;
    opacity: 0;
    visibility: hidden;
  }
  /* A section runs past the margins by itself, as it does on the page. */
  .column > :global(:not(section)) { margin-inline: var(--space-edge); }
</style>
