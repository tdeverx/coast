<!--
  The right side of the screen. No box of its own: it stands on the blur layer.
  The strip along the top matches the bar's, its content scrolls under that, and the foot leaves room for the player.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Plane from '../materials/Plane.svelte';
  import Edge from './Edge.svelte';
  let { open, label, slot = $bindable(), children }: {
    open: boolean;
    label: string;
    /** Exactly over the bar's right side, and never fades, so what travels here does not seem to move. */
    slot?: HTMLElement;
    children: Snippet;
  } = $props();
</script>

<aside class:open aria-label={label}>
  <div class="body" inert={!open}>
    <Plane>
      <!-- svelte-ignore a11y_no_noninteractive_tabindex (it scrolls, so the keyboard has to reach it) -->
      <div class="column" role="group" aria-label={label} tabindex="0">{@render children()}</div>
      <Edge at="top" falloff="left" />
      <Edge at="bottom" falloff="left" />
    </Plane>
  </div>
  <div class="strip end"><div bind:this={slot}></div></div>
</aside>

<style>
  aside { position: absolute; inset: 0 0 0 auto; width: min(100vw, var(--width-side)); }
  .body {
    position: absolute;
    inset: 0;
    visibility: hidden;
    /* As far as the blur behind it goes, so the two move as one. */
    translate: calc(var(--reach-side) + var(--space-nest));
    transition: translate var(--motion-push), visibility var(--motion-push);
  }
  .open > .body { visibility: visible; translate: 0; }
  .column {
    position: absolute;
    inset: 0;
    padding: var(--clear) var(--space-edge);
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: none;
    pointer-events: auto;
  }
  .strip { position: absolute; inset: 0 0 auto; padding: var(--space-edge); }
  .end { display: grid; justify-items: end; }
</style>
