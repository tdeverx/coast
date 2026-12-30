<!--
  What someone said about the title a page is about, with the words as the card. It has no artwork, because the page has that already.
  Words that go on past it run out into "more", so it shows there is more to read. With a `score` it is what everyone in one place thinks, as one large number.
-->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { useAnswer } from '../materials/answer.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { resized } from '../materials/resized';
  import Avatar from './Avatar.svelte';
  import Cutout from './Cutout.svelte';
  import Icon from './Icon.svelte';
  import { useNearby } from './nearby.svelte';
  import type { Face } from './note';
  import Text from './Text.svelte';
  let { from, words, score, art, stars, verdict, over, line, waits = false, href, onclick }: {
    /** Who said it. For a service its own mark stands where a face would. */
    from: Face;
    /** What they said. As much as fits, the rest is behind a press. */
    words?: string;
    /** A number in place of the words. */
    score?: string;
    /** What shows through the number, like the colours of the service it is from. Without it the number is ink. */
    art?: string;
    /** How many stars they gave, by halves. */
    stars?: number;
    /** For a place without stars: whether they liked it, in its own words. */
    verdict?: { label: string; good: boolean };
    /** Over the words in place of stars, like the minute it was said at. */
    over?: string;
    /** What belongs to who said it, at the end of that line. */
    line?: string;
    /** The words are not theirs but say why there are none, like before someone has finished it. */
    waits?: boolean;
    /** Leads to where it was written, outside this app. */
    href?: string;
    /** Opens all of it. */
    onclick?: () => void;
  } = $props();
  const { share } = useMotion(), here = useNearby(), live = $derived(!!href || !!onclick), answer = useAnswer(() => live, () => false);
  const says = $derived([from.name, score ?? words, verdict?.label, over, line].filter(Boolean).join(', '));
  let cut = $state(false);
  /** Only the browser knows whether all of it fits. */
  const measure: Attachment<HTMLElement> = (node) => resized(() => { const text = node.firstElementChild!; cut = text.scrollHeight > text.clientHeight + 1; }, node);
</script>

<div class="quote" data-corner data-answer={answer.steps || undefined} {@attach here.watch} {@attach share('--aside', () => here.aside, 'refocus', { little: true })}>
  {#if href}<a class="open" data-hit data-tint data-corner aria-label={says} {href} target="_blank" rel="noreferrer" {@attach answer.watch}></a>
  {:else if onclick}<button class="open" data-hit data-tint data-corner type="button" aria-label={says} {onclick} {@attach answer.watch}></button>{/if}
  <div class="inside">
    {#if score}<span class="score"><Cutout text={score} as="number" {art} aside={here.aside} /></span>
    {:else}
      {#if stars}<span class="top" role="img" aria-label={`${stars} ${stars === 1 ? 'star' : 'stars'}`}>{#each { length: Math.ceil(stars) }, i (i)}<i class:half={stars - i < 1}><Icon name="star" size="small" on tone="warning" /></i>{/each}</span>
      {:else if verdict}<span class="top verdict"><Icon name={verdict.good ? 'check' : 'close'} size="small" tone={verdict.good ? 'success' : 'danger'} /><Text>{verdict.label}</Text></span>
      {:else if over}<Text quiet lines={1}>{over}</Text>{/if}
      <!-- by hand: 3 lines is what a card this high has room for -->
      <span class="room"><span class="words" class:cut={cut && live} {@attach measure}><Text role="title" quiet={waits || here.aside} lines={3}>{words}</Text></span>{#if cut && live}<span class="more" aria-hidden="true"><Text role="title" quiet={!answer.steps}>more</Text></span>{/if}</span>
    {/if}
    <span class="who"><Avatar {...from} /><span class="name"><Text quiet={here.aside} lines={1}>{from.name}</Text></span>{#if line}<Text quiet lines={1}>{line}</Text>{/if}</span>
  </div>
</div>

<style>
  /* by hand: three lines of a title, with who said it and what they gave it round them, are three quarters of a card */
  .quote { --aside: 0; --corner: var(--radius); --side: calc(0.75 * var(--size-card)); position: relative; display: flex; flex: none; width: min(var(--size-panel), var(--width-page)); height: calc(0.75 * var(--size-card)); min-height: calc(3 * var(--height-row)); background: color-mix(in srgb, var(--fill-quiet) calc(100% - var(--aside) * var(--opacity-shade)), transparent); color: var(--ink); text-align: start; }
  .inside { position: relative; flex: 1; min-width: 0; display: flex; flex-direction: column; gap: var(--space-gap); margin: var(--space-gap); pointer-events: none; }
  .top { display: flex; align-items: center; gap: var(--space-tight); }
  .verdict { gap: var(--space-nest); }
  i { display: block; }
  .half { clip-path: inset(0 calc(100% / 2) 0 0); } /* by hand: half of a star */
  .room { position: relative; flex: 1; min-height: 0; font: var(--text-title); }
  .words { display: block; text-wrap: pretty; }
  /* The last line runs out before the word that stands at its end. */
  .cut { mask: linear-gradient(var(--canvas), var(--canvas)) top / 100% calc(100% - 1lh) no-repeat, linear-gradient(to right, var(--canvas) calc(100% - 2.5 * var(--size-control)), transparent calc(100% - 1.5 * var(--size-control))) bottom / 100% 1lh no-repeat; } /* by hand: as wide as that word, and as much again to fade over */
  .more { position: absolute; right: 0; top: 2lh; }
  .score { flex: 1; min-height: 0; display: flex; }
  .who { --outer-height: var(--size-control-small); display: flex; align-items: center; gap: var(--space-nest); }
  .name { flex: 1; min-width: 0; }
</style>
