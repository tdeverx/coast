<!-- What something is called, as large as it can be: its logo when it has one, or else its name, in the largest size that takes two lines. -->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { parseColour } from '../materials/readable';
  import { resized } from '../materials/resized';
  import { rootToken } from '../tokens/root';
  import { readableOn } from './readable-logo';
  import Text from './Text.svelte';
  let { name, logo, reads = false, as = 'h1' }: {
    name: string;
    /** A picture of its name, see-through round it. When it cannot be shown, the name is. */
    logo?: string;
    /** The logo was drawn for any page, like that of a network or a studio, and may be black on black here. What would be lost gets the colour of the words, and the rest keeps its own. One that cannot be read at all gives way to the name. */
    reads?: boolean;
    as?: 'h1' | 'h2' | 'h3' | 'p';
  } = $props();
  const sizes = ['hero', 'long', 'title'] as const;
  let broken = $state<string>(), wide = $state(0), size = $state(0), body = $state<HTMLElement>();
  /** What came of a logo that has to be readable. `src`: how it is shown, or nothing where it cannot be. */
  let made = $state.raw<{ of: string; src?: string }>();
  const ink = $derived(reads && logo ? rootToken('--ink') : ''), ground = $derived(reads && logo ? rootToken('--canvas') : ''), own = $derived(`${logo} ${ink} ${ground}`);
  $effect(() => {
    if (!reads || !logo) return;
    const of = own, on = parseColour(ground), words = parseColour(ink), from = logo, image = new Image();
    image.crossOrigin = 'anonymous';
    image.onerror = () => { made = { of }; };
    image.onload = () => {
      const sheet = Object.assign(document.createElement('canvas'), { width: image.naturalWidth, height: image.naturalHeight }), pen = sheet.getContext('2d', { willReadFrequently: true });
      try {
        pen!.drawImage(image, 0, 0);
        const all = pen!.getImageData(0, 0, sheet.width, sheet.height), came = readableOn(all.data, sheet.width, words!, on!);
        if (came === 'changed') pen!.putImageData(all, 0, 0);
        made = { of, src: came === 'none' ? undefined : came === 'changed' ? sheet.toDataURL() : from };
      } catch { made = { of }; } // It may not be looked at, so nobody knows whether it can be read.
    };
    image.src = from;
    return () => { image.onload = image.onerror = null; };
  });
  const waits = $derived(reads && !!logo && made?.of !== own);
  const picture = $derived(!logo || logo === broken ? undefined : reads ? (made?.of === own ? made.src : undefined) : logo);
  const measure: Attachment<HTMLElement> = (node) => {
    const stop = resized(() => { wide = node.clientWidth; }, node);
    // The letters of the page may come later than the page.
    void document.fonts.ready.then(() => { size = 0; });
    return stop;
  };
  /** Another name, or another width, is measured anew, from the largest size down. */
  const about = $derived(`${wide} ${waits} ${picture ?? ''} ${name}`);
  $effect.pre(() => { if (about) size = 0; });
  $effect(() => {
    const text = body?.firstElementChild;
    if (!about || !wide || !text || size >= sizes.length - 1) return;
    const line = parseFloat(getComputedStyle(text).lineHeight);
    // by hand: more than two lines, with room for a rounding
    if (text.scrollHeight > 2.5 * line || text.scrollWidth > text.clientWidth + 1) size++;
  });
</script>

{#if waits}
  <!-- For the moment until it is there, like any picture. -->
  <svelte:element this={as} class="logo" aria-label={name}></svelte:element>
{:else if picture}
  <svelte:element this={as} class="logo"><img src={picture} alt={name} draggable="false" onerror={() => (broken = logo)} /></svelte:element>
{:else}
  <!-- There is no smaller one than the last, so there it ends when it has to. -->
  <!-- by hand: lines, when nothing smaller is left -->
  <div class="name" title={size === sizes.length - 1 ? name : undefined} bind:this={body} {@attach measure}><Text {as} role={sizes[size]} lines={size === sizes.length - 1 ? 3 : undefined}>{name}</Text></div>
{/if}

<style>
  /* As high as two lines of the name would be. */
  .logo { margin: 0; font: var(--text-hero); }
  .logo img { display: block; max-width: min(100%, var(--width-name)); max-height: 2lh; }
  .name { overflow-wrap: anywhere; text-wrap: balance; }
</style>
