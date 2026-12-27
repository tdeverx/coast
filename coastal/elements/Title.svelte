<!-- What something is called, as large as it can be: its logo when it has one, or else its name, in the largest size that takes two lines, or one. -->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { resized } from '../materials/resized';
  import Text from './Text.svelte';
  let { name, logo, as = 'h1', short = false }: {
    name: string;
    /** A picture of its name, see-through round it. When it cannot be shown, the name is. */
    logo?: string;
    as?: 'h1' | 'h2' | 'h3' | 'p';
    /** Where there is no height for two lines of it. */
    short?: boolean;
  } = $props();
  const sizes = ['hero', 'long', 'title'] as const;
  let broken = $state<string>(), wide = $state(0), size = $state(0), body = $state<HTMLElement>();
  const picture = $derived(logo && logo !== broken ? logo : undefined);
  const measure: Attachment<HTMLElement> = (node) => {
    const stop = resized(() => { wide = node.clientWidth; }, node);
    // The letters of the page may come later than the page.
    void document.fonts.ready.then(() => { size = 0; });
    return stop;
  };
  /** Another name, or another width, is measured anew, from the largest size down. */
  const about = $derived(`${wide} ${picture ?? ''} ${name}`);
  $effect.pre(() => { if (about) size = 0; });
  $effect(() => {
    const text = body?.firstElementChild;
    if (!about || !wide || !text || size >= sizes.length - 1) return;
    const line = parseFloat(getComputedStyle(text).lineHeight);
    // by hand: more than its lines, with room for a rounding
    if (text.scrollHeight > (short ? 1.5 : 2.5) * line || text.scrollWidth > text.clientWidth + 1) size++;
  });
</script>

{#if picture}
  <svelte:element this={as} class="logo" class:short><img src={picture} alt={name} draggable="false" onerror={() => (broken = picture)} /></svelte:element>
{:else}
  <!-- There is no smaller one than the last, so there it ends when it has to. -->
  <!-- by hand: lines, when nothing smaller is left -->
  <div class="name" title={size === sizes.length - 1 ? name : undefined} bind:this={body} {@attach measure}><Text {as} role={sizes[size]} lines={size === sizes.length - 1 ? (short ? 2 : 3) : undefined}>{name}</Text></div>
{/if}

<style>
  /* As high as two lines of the name would be. */
  .logo { margin: 0; font: var(--text-hero); }
  .logo img { display: block; max-width: min(100%, var(--width-name)); max-height: 2lh; }
  .short img { max-height: 1lh; }
  .name { overflow-wrap: anywhere; text-wrap: balance; }
</style>
