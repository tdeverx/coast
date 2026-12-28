<!--
  A ticket round the one `Card`: when someone saw it, and with whom. Its paper is the picture once more, blurred. The stub under the holes comes a little loose when it is pointed at.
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
  import Text from './Text.svelte';
  let { day, line, art, faces = [], tone, wide = false, onclick, children }: {
    /** When it was. */
    day: string;
    /** Where, or at what time. */
    line?: string;
    /** What its paper is made of: the picture of the card. */
    art?: string;
    /** Who else was there. */
    faces?: Face[];
    /** Its paper in a colour, in place of the picture. */
    tone?: 'success' | 'warning' | 'info' | 'danger';
    /** As wide as a panel, and its card with it, for one that has a page to itself. Its card is a `wide` one. */
    wide?: boolean;
    /** Pressing the stub does this, the same as its card. The keyboard and screen readers have the card for it. */
    onclick?: () => void;
    /** The `Card`. */
    children: Snippet;
  } = $props();
  const { share } = useMotion(), here = useNearby(undefined, true), answer = useAnswer(() => !!onclick, () => false);
</script>

{#snippet paper(from: 'top' | 'bottom')}<span class="paper"><span class="sheet" data-corner data-tone={tone}>{#if art && !tone}<Blurred {art} {from} /><i></i>{/if}</span></span>{/snippet}

<div class="ticket" class:wide {@attach here.watch} {@attach share('--near', () => Math.max(Number(here.near), Math.min(answer.steps, 1)), 'push')} {@attach share('--aside', () => here.aside, 'refocus')}>
  <div class="part main">{@render paper('top')}<div class="card">{@render children()}</div></div>
  <div class="part stub">{@render paper('bottom')}<div class="said"><span class="when"><Text lines={1}>{day}</Text>{#if line}<Text role="small" quiet lines={1}>{line}</Text>{/if}</span>{#if faces.length}<Heads {faces} small />{/if}</div>{#if onclick}<button type="button" tabindex="-1" aria-hidden="true" {onclick} {@attach answer.watch}></button>{/if}</div>
</div>

<style>
  .ticket { --near: 0; --aside: 0; width: max-content; text-align: start; }
  /* The card is as high as its shape is at that width. */
  .wide { --outer-card: calc((var(--size-panel) - 2 * var(--space-nest)) / (var(--shape-wide))); width: auto; }
  .part { position: relative; }
  /* The card has the nested gap round it, so the corner of the paper runs along with its own. */
  .main { padding: var(--space-nest) 0; }
  /* The paper is the room round it, so a card that brings its own leaves that out. */
  .card { --outer-room: 0; margin-inline: var(--space-nest); }
  .paper { --hole: var(--space-nest); --hair: calc(var(--hole) + var(--size-line) / 4); position: absolute; inset: 0; overflow: hidden; } /* by hand: a soft edge as thin as a hair, so it does not look torn */
  /* Round on every side, and longer than the part it is on: what is past the tear is cut off with it. The holes are not its own, because Zen draws the corners of a box that cuts itself off and has a mask as plain circles. */
  .sheet { --corner: calc(var(--radius) + var(--space-nest)); --side: var(--outer-card, var(--size-card)); --past: calc(-2 * var(--corner)); --share: calc(1 - var(--aside) * 0.6); position: absolute; inset: 0 0 var(--past); overflow: hidden; background: color-mix(in srgb, var(--ink) calc(var(--share) * 0.14 * 100%), var(--canvas)); } /* by hand: paper has to stand out from a black page, and steps back as far as a card */
  /* by hand: words can be read on it, a black picture still makes a ticket on a black page, and it steps back as far as a card */
  i { position: absolute; inset: 0; background: color-mix(in srgb, color-mix(in srgb, var(--ink) calc(var(--share) * 0.3 * 100%), var(--canvas)) calc(100% * (0.45 + var(--aside) * 0.3)), transparent); }
  .sheet[data-tone='success'] { --tone: var(--success); }
  .sheet[data-tone='warning'] { --tone: var(--warning); }
  .sheet[data-tone='info'] { --tone: var(--info); }
  .sheet[data-tone='danger'] { --tone: var(--danger); }
  /* by hand: a paper in a colour, dark enough for words */
  .sheet[data-tone] { background: color-mix(in srgb, var(--tone) calc(var(--share) * 0.4 * 100%), var(--canvas)); }
  .stub .sheet { --corner: var(--space-gap); inset: var(--past) 0 0; }
  /* Where the two meet there is half a hole on both sides. */
  .main > .paper { mask-image: radial-gradient(circle at 0 100%, transparent var(--hole), var(--canvas) var(--hair)), radial-gradient(circle at 100% 100%, transparent var(--hole), var(--canvas) var(--hair)); mask-composite: intersect; }
  .stub > .paper { mask-image: radial-gradient(circle at 0 0, transparent var(--hole), var(--canvas) var(--hair)), radial-gradient(circle at 100% 0, transparent var(--hole), var(--canvas) var(--hair)); mask-composite: intersect; }
  /* The holes someone tears it off along. */
  .main::after { content: ''; position: absolute; inset: auto var(--space-gap) 0; height: var(--size-line); background: repeating-linear-gradient(to right, var(--canvas) 0 var(--space-tight), transparent 0 var(--space-nest)); }
  .stub { transform-origin: top left; transform: translateY(calc(var(--near) * var(--space-tight))) rotate(calc(var(--near) * 0.008turn)); } /* by hand: loose, not gone */
  .said { position: relative; display: flex; align-items: center; gap: var(--space-nest); margin-inline: var(--space-gap); padding-block: var(--space-nest); }
  /* Over what it says, so all of the stub can be pressed. */
  button { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
  .when { flex: 1; width: 0; }
</style>
