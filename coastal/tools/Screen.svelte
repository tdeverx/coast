<!--
  A whole screen inside a page, to look at a piece that places itself at the edges of one. As wide as there is room, or as narrow as a phone.
  It is a page of its own in there, so everything that asks how big the screen is gets a true answer. For building only.
-->
<script lang="ts">
  import { useMotion } from '../materials/linked.svelte';
  let { src, label, phone = false, width, fit = false }: {
    /** The page to show. When only what comes after the `#` changes, it hears so and does not start over. */
    src: string;
    /** For a screen reader. */
    label: string;
    phone?: boolean;
    /** This many px wide instead, or as wide as there is room. */
    width?: number;
    /** Half as high, for above the options in a side. */
    fit?: boolean;
  } = $props();
  const { follow } = useMotion();
</script>

<div class="screen" class:phone class:asked={width !== undefined} class:fit data-corner {@attach follow('--asked', () => width)}><iframe {src} title={label} loading="lazy"></iframe></div>

<style>
  .screen { --asked: 0px; --corner: var(--radius); --side: var(--size-panel); width: 100%; height: calc(2 * var(--size-panel)); max-height: calc(100svh - 2 * var(--reach-blur)); overflow: hidden; pointer-events: auto; }
  .fit { height: calc((100svh - 2 * var(--reach-blur) - 2 * var(--space-section)) / 2); }
  .phone { margin-inline: auto; flex: none; width: min(100%, var(--size-panel)); }
  .asked { margin-inline: auto; flex: none; width: min(100%, var(--asked)); }
  iframe { display: block; width: 100%; height: 100%; border: 0; }
</style>
