<!-- A number or a few words as a window: the picture shows through the letters. A number is as high as the piece it stands in says, words are as high as a large title. Words can lead to what they name. -->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { useAnswer } from '../materials/answer.svelte';
  import { isMarked, unmarked } from '../materials/grey';
  import { useMotion } from '../materials/linked.svelte';
  import { together } from '../materials/together';
  import { untrack } from 'svelte';
  let { text, art, as = 'words', large = false, aside = false, href, onclick }: {
    text: string;
    /** What shows through. Without it the letters are ink. Another one comes up in the place of the one before, once it has loaded. */
    art?: string;
    /** Words stand in a title. A number is cut off right round its digits, so it can stand on the same foot as a card. */
    as?: 'words' | 'number';
    /** Words as large as the name in a `Hero`, for what heads a part of a page. */
    large?: boolean;
    /** Another one beside it is pointed at. */
    aside?: boolean;
    /** Goes there: a real link. */
    href?: string;
    /** Opens what the words name. Pointed at, more ink comes over the picture. */
    onclick?: (event: MouseEvent) => void;
  } = $props();
  const { fade, share } = useMotion(), id = $props.id();
  const live = $derived(!!href || !!onclick), answer = useAnswer(() => live, () => false);
  /** Two pictures on each other: the one under it is always all there, and the one over it comes up or goes. So nothing shines through while they change. */
  let under = $state(untrack(() => art)), above = $state<string>(), up = $state(false), moves = $state(false);
  const shown = $derived(up ? above : under);
  $effect(() => {
    const next = art;
    if (moves || next === shown) return;
    let here = true;
    const go = () => { if (!here) return; moves = true; if (up) { under = next; up = false; } else { above = next; up = true; } };
    if (!next) { go(); return () => { here = false; }; }
    const picture = new Image();
    picture.onload = go; picture.src = unmarked(next);
    return () => { here = false; };
  });
  const came = () => { moves = false; };
  /** All of its words change at once, so the first one says when that is done. */
  const lies = (i: number) => fade(() => up, 'refocus', i ? undefined : { came, gone: () => { above = undefined; came(); } }) as Attachment<Element> as Attachment<SVGGElement>;
  /** Each word is a window of its own, so they go on to the next line like any words do. */
  const parts = $derived(as === 'number' ? [text] : text.split(/\s+/).filter(Boolean));
  let size = $state(0), longs = $state<number[]>([]);
  /** Only the browser knows how wide the letters are, and only once the font is there. */
  const measure = (i: number, says: string): Attachment<SVGTextElement> => (node) => {
    let here = true;
    const read = () => { if (here && says) { size = parseFloat(getComputedStyle(node).fontSize); longs[i] = node.getComputedTextLength(); } };
    // A whole row of numbered cards arrives together. Measure their letters in the same pass.
    const stop = together(node, () => {
      read();
      void document.fonts.ready.then(read);
    });
    return () => { here = false; stop(); };
  };
  /** One picture goes on through all of the words: where each begins in it, and how long all of it is. by hand: a space is a quarter as wide as the text is high */
  const begins = $derived(parts.map((_, i) => longs.slice(0, i).reduce((sum, long) => sum + long + size / 4, 0)));
  const whole = $derived((begins.at(-1) ?? 0) + (longs[parts.length - 1] ?? 0));
  // by hand: where Inter's digits and letters begin and end, as parts of the size of the text
  const box = $derived(as === 'number' ? { foot: 0.74, high: 0.755 } : { foot: 0.92, high: 1.32 });
</script>

{#snippet drawn(part: string, i: number)}{@const across = { x: -(begins[i] ?? 0), width: whole, height: '100%', preserveAspectRatio: 'xMidYMid slice' }}<svg class="cutout" preserveAspectRatio="xMinYMax meet" data-as={as} data-grey={(shown && isMarked(shown)) || undefined} class:large role={i ? undefined : 'img'} aria-label={i ? undefined : text} aria-hidden={i ? true : undefined} viewBox="0 0 {longs[i] || 1} {size * box.high || 1}" {@attach share('--aside', () => aside, 'refocus', { little: true })} {@attach share('--near', () => answer.steps > 0, 'carry', { little: true })} {@attach share('--held', () => answer.steps > 2, 'carry')}>
  <clipPath id="{id}-{i}"><text x="0" y={size * box.foot} {@attach measure(i, part)}>{part}</text></clipPath>
  <g clip-path="url(#{id}-{i})">
    {@render through(under)}
    <g class="above" {@attach lies(i)}>{#if up || above}{@render through(above)}{/if}</g>
    <rect class="dark" width="100%" height="100%" />
  </g>
</svg>
{#snippet through(art?: string)}<rect class="ink" width="100%" height="100%" />{#if art}{@const href = unmarked(art)}<image {href} {...across} />{#if as === 'words'}<image class="again" {href} {...across} />{/if}<rect class="light" width="100%" height="100%" />{/if}{/snippet}{/snippet}
{#snippet part(one: string, i: number)}{@const rest = { tabindex: i ? -1 : undefined, 'aria-hidden': i ? true : undefined }}{#if href}<a class="leads" {href} {onclick} {...rest} {@attach answer.watch}>{@render drawn(one, i)}</a>{:else if onclick}<button class="leads" type="button" {onclick} {...rest} {@attach answer.watch}>{@render drawn(one, i)}</button>{:else}{@render drawn(one, i)}{/if}{/snippet}

<!-- It has no box of its own, so in a title its words stand in one line with the plain words round them. -->
<span class="all" class:words={as === 'words'} class:large>{#each parts as one, i (i)}{#if i}{' '}{/if}{@render part(one, i)}{/each}</span>

<style>
  .all { display: contents; }
  .words { font: var(--text-hero-long); }
  .words.large { font: var(--text-hero); }
  .leads { position: relative; display: block; flex: none; max-width: 100%; padding: 0; border: 0; background: none; color: inherit; text-decoration: none; cursor: pointer; pointer-events: auto; }
  .cutout { --aside: 0; --near: 0; --held: 0; display: block; flex: none; width: auto; font: var(--text-hero); overflow: visible; }
  .words > :is(.leads, .cutout) { display: inline-block; vertical-align: top; }
  /* by hand: large words stand further apart than a title leaves between two things, by as much as letters this high need */
  .large > :is(.leads, .cutout):not(:last-child) { margin-inline-end: calc(1lh * 0.25 - var(--space-nest)); }
  /* The space before a word belongs to it as well, so a press or a pointer between two never falls through. */
  .leads + .leads::before { content: ''; position: absolute; inset: 0 100% 0 calc(1lh * -0.27); } /* by hand: a little more than a space */
  /* by hand: as high as its box above, so words in the title's own size beside it stand on the same line */
  [data-as='words'] { font: var(--text-hero-long); height: calc(1lh * 1.32 / 1.12); max-width: 100%; }
  .large[data-as='words'] { font: var(--text-hero); height: calc(1lh * 1.32); } /* by hand: as said above */
  /* The picture over itself, so that a night sky is light enough to read in letters this small and keeps its colour. */
  .again { mix-blend-mode: screen; }
  [data-as='words'] g { isolation: isolate; }
  .above { opacity: 0; visibility: hidden; }
  /* One too wide for where it stands is smaller, on the same foot. */
  [data-as='number'] { height: 100%; max-width: 100%; }
  text { font: var(--text-hero); letter-spacing: var(--tracking-tight); font-variant-numeric: lining-nums; }
  .ink { fill: var(--ink); }
  /* by hand: a dark picture still has to read as a letter on a black page. More of it answers, and most while it is held down */
  .light { fill: var(--ink); fill-opacity: calc(0.3 + var(--near) * 0.3 + var(--held) * 0.2); }
  .dark { fill: var(--canvas); fill-opacity: calc(var(--aside) * var(--opacity-shade)); }
</style>
