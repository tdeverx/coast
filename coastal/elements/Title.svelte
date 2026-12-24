<!-- What something is called, as large as it can be: its logo when it has one, or else its name, in the largest size that takes two lines. -->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import Text from './Text.svelte';
  let { name, logo, as = 'h1' }: {
    name: string;
    /** A picture of its name, see-through round it. When it cannot be shown, the name is. */
    logo?: string;
    as?: 'h1' | 'h2' | 'h3' | 'p';
  } = $props();
  const sizes = ['hero', 'long', 'title'] as const;
  let broken = $state<string>(), wide = $state(0), size = $state(0), body = $state<HTMLElement>();
  const picture = $derived(logo && logo !== broken ? logo : undefined);
  const measure: Attachment<HTMLElement> = (node) => {
    const read = () => { wide = node.clientWidth; };
    const watch = new ResizeObserver(read);
    watch.observe(node);
    // The letters of the page may come later than the page.
    void document.fonts.ready.then(() => { size = 0; });
    return () => watch.disconnect();
  };
  /** Another name, or another width, is measured anew, from the largest size down. */
  const about = $derived(`${wide} ${picture ?? ''} ${name}`);
  $effect.pre(() => { if (about) size = 0; });
  $effect(() => {
    const text = body?.firstElementChild;
    if (!about || !wide || !text || size >= sizes.length - 1) return;
    const line = parseFloat(getComputedStyle(text).lineHeight);
    if (text.scrollHeight > 2.5 * line || text.scrollWidth > text.clientWidth + 1) size++;
  });
</script>

{#if picture}
  <svelte:element this={as} class="logo"><img src={picture} alt={name} draggable="false" onerror={() => (broken = picture)} /></svelte:element>
{:else}
  <div class="name" data-size={sizes[size]} title={size === sizes.length - 1 ? name : undefined} bind:this={body} {@attach measure}><Text {as} role={sizes[size]}>{name}</Text></div>
{/if}

<style>
  /* As high as two lines of the name would be. */
  .logo { margin: 0; font: var(--text-hero); }
  .logo img { display: block; max-width: min(100%, calc(var(--size-panel) * 1.25)); max-height: 2lh; }
  .name { overflow-wrap: anywhere; text-wrap: balance; }
  /* There is no smaller one, so here it ends when it has to. */
  .name[data-size='title'] > :global(.text) { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden; }
</style>
