<script lang="ts">
  let { src }: { src?: string | null } = $props();
  // The card's own surface is the empty-artwork treatment. Reveal only a
  // loaded image, including cached images that loaded before hydration.
  function reveal(image: HTMLImageElement) {
    const show = () => image.toggleAttribute('data-loaded', image.naturalWidth > 0);
    const hide = () => image.removeAttribute('data-loaded');
    image.addEventListener('load', show);
    image.addEventListener('error', hide);
    if (image.complete) show();
    return {
      destroy() {
        image.removeEventListener('load', show);
        image.removeEventListener('error', hide);
      },
    };
  }
</script>

{#if src}
  {#key src}<img use:reveal {src} alt="" loading="lazy" decoding="async" />{/key}
{/if}

<style>
  img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; opacity:0; z-index:-1; }
  img:global([data-loaded]) { opacity:.25; }
</style>
