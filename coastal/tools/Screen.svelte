<!--
  A whole screen inside a page, to look at a piece that places itself at the edges of one. As wide as there is room, or as narrow as a phone.
  It is a page of its own in there, so everything that asks how big the screen is gets a true answer. For building only.
-->
<script lang="ts">
  let { src, label, phone = false }: {
    /** The page to show. When only what comes after the `#` changes, it hears so and does not start over. */
    src: string;
    /** For a screen reader. */
    label: string;
    phone?: boolean;
  } = $props();
</script>

<div class="screen" class:phone data-corner><iframe {src} title={label} loading="lazy"></iframe></div>

<style>
  .screen { --corner: var(--radius); --side: var(--size-panel); width: 100%; height: calc(2 * var(--size-panel)); max-height: calc(100svh - 2 * var(--reach-blur)); overflow: hidden; pointer-events: auto; }
  .phone { flex: none; width: min(100%, var(--size-panel)); }
  iframe { display: block; width: 100%; height: 100%; border: 0; }
</style>
