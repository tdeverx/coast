<!--
  The right side of the screen. No box of its own: it stands on the blur layer.
  Its content scrolls under the blur at both ends, right to the edge. A header and a foot stay put over all of it.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Plane from '../materials/Plane.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Edge from './Edge.svelte';
  let { open, label, header, foot, footed = true, covered = false, children }: {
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
    children: Snippet;
  } = $props();
  const { slide, fade } = useMotion();
</script>

<aside aria-label={label}>
  <div class="body" inert={!open} {@attach slide(() => open, 'push')}>
    <Plane past>
      <!-- svelte-ignore a11y_no_noninteractive_tabindex (it scrolls, so the keyboard has to reach it) -->
      <div class="column" role="group" aria-label={label} tabindex="0" inert={covered} {@attach fade(() => !covered)}>{@render children()}</div>
    </Plane>
    <!-- Outside the plane, or they would not see what scrolls on it. -->
    <Edge at="top" falloff="left" />
    <Edge at="bottom" falloff="left" />
    {#if foot}<Plane><div class="foot" inert={!footed || covered} {@attach slide(() => footed && !covered, 'push')}>{@render foot()}</div></Plane>{/if}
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
    translate: calc(var(--reach-side) + var(--space-section));
  }
  .foot { position: absolute; inset: auto 0 var(--space-edge); display: grid; justify-items: center; visibility: hidden; translate: 0 var(--reach-blur); }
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
  /* A section runs past the margins by itself, as it does on the page. */
  .column > :global(:not(section)) { margin-inline: var(--space-edge); }
</style>
