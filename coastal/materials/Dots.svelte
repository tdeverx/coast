<!--
  The grid of dots a canvas is made of, on the page colour. It goes on past every edge, so there is no end to it.
  A canvas that moves says where it is, and the dots go along: `--x` and `--y` in px, `--zoom`, and `--every` for fewer of them far off.
-->
<script lang="ts">
  let { element = $bindable() }: {
    /** What draws them, for the canvas that moves it. */
    element?: HTMLElement;
  } = $props();
</script>

<div class="dots" bind:this={element} aria-hidden="true"></div>

<style>
  /* Two panels side by side are sixteen dots apart, so the middle of each is on one, and so is the middle between them. They start one dot past the edge and never go further than that. */
  .dots {
    /* by hand: dots from one panel to the next */
    --x: 0px; --y: 0px; --zoom: 1; --every: 1; --tile: calc((var(--wide, min(var(--size-panel), var(--width-page))) + var(--space-gap)) / 16 * var(--zoom) * var(--every)); --dot: color-mix(in srgb, var(--ink) var(--opacity-off), transparent);
    position: absolute; inset: calc(-1 * var(--tile)); translate: mod(var(--x), var(--tile)) mod(var(--y), var(--tile)); pointer-events: none;
    background: radial-gradient(circle, var(--dot) calc(var(--size-line) / 2), transparent var(--size-line)) calc(var(--tile) / -2) calc(var(--tile) / -2) / var(--tile) var(--tile);
  }
</style>
