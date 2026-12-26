<!-- A number or a few words as a window: the picture shows through the letters. A number is as high as the piece it stands in says, words are as high as a large title. -->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { useMotion } from '../materials/linked.svelte';
  let { text, art, as = 'words', aside = false }: {
    text: string;
    /** What shows through. Without it the letters are ink. */
    art?: string;
    /** Words stand in a title. A number is cut off right round its digits, so it can stand on the same foot as a card. */
    as?: 'words' | 'number';
    /** Another one beside it is pointed at. */
    aside?: boolean;
  } = $props();
  const { share } = useMotion(), id = $props.id();
  let size = $state(0), long = $state(0);
  /** Only the browser knows how wide the letters are, and only once the font is there. */
  const measure: Attachment<SVGTextElement> = (node) => {
    let here = true;
    const says = text;
    const read = () => { if (here && says) { size = parseFloat(getComputedStyle(node).fontSize); long = node.getComputedTextLength(); } };
    read(); void document.fonts.ready.then(read);
    return () => { here = false; };
  };
  // by hand: where Inter's digits and letters begin and end, as parts of the size of the text
  const box = $derived(as === 'number' ? { foot: 0.74, high: 0.755 } : { foot: 0.92, high: 1.16 });
</script>

<svg class="cutout" data-as={as} role="img" aria-label={text} viewBox="0 0 {long || 1} {size * box.high || 1}" {@attach share('--aside', () => aside, 'refocus')}>
  <clipPath {id}><text x="0" y={size * box.foot} {@attach measure}>{text}</text></clipPath>
  <g clip-path="url(#{id})">
    <rect class="ink" width="100%" height="100%" />
    {#if art}<image href={art} width="100%" height="100%" preserveAspectRatio="xMidYMid slice" /><rect class="light" width="100%" height="100%" />{/if}
    <rect class="dark" width="100%" height="100%" />
  </g>
</svg>

<style>
  .cutout { --aside: 0; display: block; flex: none; width: auto; font: var(--text-hero); overflow: visible; }
  [data-as='words'] { height: 1lh; font: var(--text-hero-long); }
  [data-as='number'] { height: 100%; }
  text { font: var(--text-hero); letter-spacing: var(--tracking-tight); font-variant-numeric: lining-nums; }
  .ink { fill: var(--ink); }
  /* by hand: a dark picture still has to read as a letter on a black page */
  .light { fill: var(--ink); fill-opacity: 0.3; }
  /* by hand: the shade, as the rest of a row takes it in Look */
  .dark { fill: var(--canvas); fill-opacity: calc(var(--aside) * 0.6); }
</style>
