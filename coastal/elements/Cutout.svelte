<!-- A number or a few words as a window: the picture shows through the letters. A number is as high as the piece it stands in says, words are as high as a large title. Words can lead to what they name. -->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { useAnswer } from '../materials/answer.svelte';
  import { useMotion } from '../materials/linked.svelte';
  let { text, art, as = 'words', large = false, aside = false, href, onclick }: {
    text: string;
    /** What shows through. Without it the letters are ink. */
    art?: string;
    /** Words stand in a title. A number is cut off right round its digits, so it can stand on the same foot as a card. */
    as?: 'words' | 'number';
    /** Words as large as the name of a page, for a page that is made of them. */
    large?: boolean;
    /** Another one beside it is pointed at. */
    aside?: boolean;
    /** Goes there: a real link. */
    href?: string;
    /** Opens what the words name. Pointed at, more ink comes over the picture. */
    onclick?: (event: MouseEvent) => void;
  } = $props();
  const { share } = useMotion(), id = $props.id();
  const live = $derived(!!href || !!onclick), answer = useAnswer(() => live, () => false);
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
  const box = $derived(as === 'number' ? { foot: 0.74, high: 0.755 } : { foot: 0.92, high: 1.32 });
</script>

{#snippet drawn()}<svg class="cutout" class:large data-as={as} role="img" aria-label={text} viewBox="0 0 {long || 1} {size * box.high || 1}" {@attach share('--aside', () => aside, 'refocus')} {@attach share('--near', () => answer.steps > 0, 'carry')} {@attach share('--held', () => answer.steps > 2, 'carry')}>
  <clipPath {id}><text x="0" y={size * box.foot} {@attach measure}>{text}</text></clipPath>
  <g clip-path="url(#{id})">
    <rect class="ink" width="100%" height="100%" />
    {#if art}<image href={art} width="100%" height="100%" preserveAspectRatio="xMidYMid slice" />{#if as === 'words'}<image class="again" href={art} width="100%" height="100%" preserveAspectRatio="xMidYMid slice" />{/if}<rect class="light" width="100%" height="100%" />{/if}
    <rect class="dark" width="100%" height="100%" />
  </g>
</svg>{/snippet}

{#if href}<a class="leads" {href} {onclick} {@attach answer.watch}>{@render drawn()}</a>{:else if onclick}<button class="leads" type="button" {onclick} {@attach answer.watch}>{@render drawn()}</button>{:else}{@render drawn()}{/if}

<style>
  .leads { display: block; flex: none; max-width: 100%; padding: 0; border: 0; background: none; color: inherit; text-decoration: none; cursor: pointer; pointer-events: auto; }
  .cutout { --aside: 0; --near: 0; --held: 0; display: block; flex: none; width: auto; font: var(--text-hero); overflow: visible; }
  /* by hand: as high as its box above, so words in the title's own size beside it stand on the same line */
  [data-as='words'] { font: var(--text-hero-long); height: calc(1lh * 1.32 / 1.12); }
  .large[data-as='words'] { font: var(--text-hero); height: calc(1lh * 1.32); max-width: 100%; } /* by hand: as high as its box above */
  /* The picture over itself, so that a night sky is light enough to read in letters this small and keeps its colour. */
  .again { mix-blend-mode: screen; }
  [data-as='words'] g { isolation: isolate; }
  [data-as='number'] { height: 100%; }
  text { font: var(--text-hero); letter-spacing: var(--tracking-tight); font-variant-numeric: lining-nums; }
  .ink { fill: var(--ink); }
  /* by hand: a dark picture still has to read as a letter on a black page. More of it answers, and most while it is held down */
  .light { fill: var(--ink); fill-opacity: calc(0.3 + var(--near) * 0.3 + var(--held) * 0.2); }
  [data-as='words'] .light { fill-opacity: calc(0.22 + var(--near) * 0.4 + var(--held) * 0.15); } /* by hand: as said above */
  /* by hand: the shade, as the rest of a row takes it in Look */
  .dark { fill: var(--canvas); fill-opacity: calc(var(--aside) * 0.6); }
</style>
