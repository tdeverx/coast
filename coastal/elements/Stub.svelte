<!--
  A ticket round the one `Card`: when someone saw it, and with whom. Its paper is the picture once more, blurred, in one piece across both parts. The stub under the holes comes a little loose when it is pointed at.
  The card stays the same card, and answers as it does anywhere.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useAnswer } from '../materials/answer.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Blurred from '../materials/Blurred.svelte';
  import Heads from './Heads.svelte';
  import { useNearby } from './nearby.svelte';
  import type { Face } from './note';
  import Named from './Named.svelte';
  let { day, line, art, faces = [], wide = false, onclick, children }: {
    /** When it was. */
    day: string;
    /** Where, or at what time. */
    line?: string;
    /** What its paper is made of: the picture of the card. */
    art?: string;
    /** Who else was there. */
    faces?: Face[];
    /** As wide as a panel, and its card with it, for one that has a page to itself. Its card is a `wide` one. */
    wide?: boolean;
    /** Pressing the stub does this, the same as its card. The keyboard and screen readers have the card for it. */
    onclick?: () => void;
    /** The `Card`. */
    children: Snippet;
  } = $props();
  const { share } = useMotion(), here = useNearby(undefined, true), answer = useAnswer(() => !!onclick, () => false);
  /** How high both parts are, so each shows its own piece of one paper. */
  let main = $state(0), foot = $state(0);
  const put = (values: Record<string, number>) => (node: HTMLElement) => { for (const [name, much] of Object.entries(values)) node.style.setProperty(name, `${much}px`); };
</script>

{#snippet paper()}<span class="paper"><span class="sheet" data-corner>{#if art}<span class="whole"><Blurred {art} /></span><i></i>{/if}</span><b></b><b></b></span>{/snippet}

<div class="ticket" class:wide {@attach put({ '--main': main, '--foot': foot })} {@attach here.watch} {@attach share('--near', () => Math.max(Number(here.near), Math.min(answer.steps, 1)), 'push')} {@attach share('--aside', () => here.aside, 'refocus')}>
  <div class="part main" bind:offsetHeight={main}>{@render paper()}<div class="card">{@render children()}</div><span class="tear"></span></div>
  <div class="part stub" bind:offsetHeight={foot}>{@render paper()}<div class="said"><span class="when"><Named name={day} {line} /></span>{#if faces.length}<Heads {faces} small />{/if}</div>{#if onclick}<button data-hit type="button" tabindex="-1" aria-hidden="true" {onclick} {@attach answer.watch}></button>{/if}</div>
</div>

<style>
  /* Its stub hangs lower at the far end when it comes loose, further than a row leaves free, so the ticket keeps that room itself. */
  .ticket { --near: 0; --aside: 0; --main: 0px; --foot: 0px; width: max-content; padding-block-end: var(--space-gap); text-align: start; }
  /* The card is as high as its shape is at that width: a panel, or the whole page on a phone that is narrower. */
  .wide { --outer-card: calc((min(var(--size-panel), var(--width-page)) - 2 * var(--space-nest)) / (var(--shape-wide))); width: auto; }
  .part { position: relative; }
  /* The card has the nested gap round it, so the corner of the paper runs along with its own. */
  .main { padding: var(--space-nest) 0; }
  /* The paper is the room round it, so a card that brings its own leaves that out. */
  .card { --outer-room: 0; margin-inline: var(--space-nest); }
  .paper { --hole: var(--space-nest); --hair: calc(var(--hole) + var(--size-line) / 4); position: absolute; inset: 0; overflow: hidden; } /* by hand: a soft edge as thin as a hair, so it does not look torn */
  /* Round on every side, and longer than the part it is on: what is past the tear is cut off with it. The holes are not its own, because Zen draws the corners of a box that cuts itself off and has a mask as plain circles. */
  .sheet { --corner: calc(var(--radius) + var(--space-nest)); --side: var(--outer-card, var(--size-card)); --past: calc(-2 * var(--corner)); --seen: calc(100% - var(--aside) * var(--opacity-shade)); position: absolute; inset: 0 0 var(--past); overflow: hidden; background: color-mix(in srgb, var(--ink) calc(var(--seen) * 0.14), var(--canvas)); } /* by hand: paper has to stand out from a black page, and steps back as far as a card */
  /* by hand: words can be read on it, and a black picture still makes a ticket on a black page */
  i { position: absolute; inset: 0; background: color-mix(in srgb, color-mix(in srgb, var(--ink) calc(var(--seen) * 0.3), var(--canvas)) calc(100% * (0.45 + var(--aside) * 0.3)), transparent); }
  /* As high as the ticket, so the picture runs on under the tear. */
  .whole { position: absolute; inset: 0 0 auto; height: calc(var(--main) + var(--foot)); }
  .stub .whole { inset: auto 0 0; }
  .stub .sheet { --corner: var(--space-gap); inset: var(--past) 0 0; }
  /* Where the two meet there is half a hole on both sides. */
  .main > .paper { mask-image: radial-gradient(circle at 0 100%, transparent var(--hole), var(--canvas) var(--hair)), radial-gradient(circle at 100% 100%, transparent var(--hole), var(--canvas) var(--hair)); mask-composite: intersect; }
  .stub > .paper { mask-image: radial-gradient(circle at 0 0, transparent var(--hole), var(--canvas) var(--hair)), radial-gradient(circle at 100% 0, transparent var(--hole), var(--canvas) var(--hair)); mask-composite: intersect; }
  /* The same two holes once more, for glass over it: that sees no mask. On the page they are cut out with the rest. */
  b { position: absolute; bottom: calc(-1 * var(--hole)); left: calc(-1 * var(--hole)); width: calc(2 * var(--hole)); height: calc(2 * var(--hole)); border-radius: var(--radius-round); background: var(--canvas); }
  b + b { left: auto; right: calc(-1 * var(--hole)); }
  .stub b { bottom: auto; top: calc(-1 * var(--hole)); }
  /* The holes someone tears it off along. */
  .tear { position: absolute; inset: auto var(--space-gap) 0; height: var(--size-line); background: repeating-linear-gradient(to right, var(--canvas) 0 var(--space-tight), transparent 0 var(--space-nest)); }
  .stub { transform-origin: top left; transform: translateY(calc(var(--near) * var(--space-tight))) rotate(calc(var(--near) * 0.008turn)); } /* by hand: loose, not gone */
  .said { position: relative; display: flex; align-items: center; gap: var(--space-nest); margin-inline: var(--space-gap); padding-block: var(--space-nest); }
  .when { flex: 1; width: 0; }
</style>
