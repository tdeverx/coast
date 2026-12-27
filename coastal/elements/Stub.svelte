<!--
  A ticket round the one `Card`: when someone saw it, and with whom. Its paper is the picture once more, blurred. The stub under the holes comes a little loose when it is pointed at.
  The card stays the same card, and answers as it does anywhere.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Blurred from '../materials/Blurred.svelte';
  import Heads from './Heads.svelte';
  import { useNearby } from './nearby.svelte';
  import type { Face } from './note';
  import Text from './Text.svelte';
  let { day, line, art, faces = [], children }: {
    /** When it was. */
    day: string;
    /** Where, or at what time. */
    line?: string;
    /** What its paper is made of: the picture of the card. */
    art?: string;
    /** Who else was there. */
    faces?: Face[];
    /** The `Card`. */
    children: Snippet;
  } = $props();
  const { share } = useMotion(), here = useNearby(undefined, true);
</script>

{#snippet print(from: 'top' | 'bottom')}{#if art}<Blurred {art} {from} /><i></i>{/if}{/snippet}

<div class="ticket" {@attach here.watch} {@attach share('--near', () => here.near, 'push')} {@attach share('--aside', () => here.aside, 'refocus')}>
  <div class="part main"><span class="paper" data-corner>{@render print('top')}</span><div class="card">{@render children()}</div></div>
  <div class="part stub"><span class="paper" data-corner>{@render print('bottom')}</span><div class="said"><span class="when"><Text lines={1}>{day}</Text>{#if line}<Text role="small" quiet lines={1}>{line}</Text>{/if}</span>{#if faces.length}<Heads {faces} small />{/if}</div></div>
</div>

<style>
  .ticket { --near: 0; --aside: 0; width: max-content; }
  .part { position: relative; }
  /* The card has the nested gap round it, so the corner of the paper runs along with its own. */
  .main { padding: var(--space-nest) 0; }
  .card { margin-inline: var(--space-nest); }
  .paper { --corner: calc(var(--radius) + var(--space-nest)); --side: var(--size-card); --hole: var(--space-nest); --hair: calc(var(--hole) + var(--size-line) / 4); --share: calc(1 - var(--aside) * 0.6); position: absolute; inset: 0; overflow: hidden; background: color-mix(in srgb, var(--ink) calc(var(--share) * 0.14 * 100%), var(--canvas)); } /* by hand: paper has to stand out from a black page, and steps back as far as a card */
  /* by hand: words can be read on it, a black picture still makes a ticket on a black page, and it steps back as far as a card */
  i { position: absolute; inset: 0; background: color-mix(in srgb, color-mix(in srgb, var(--ink) calc(var(--share) * 0.3 * 100%), var(--canvas)) calc(100% * (0.45 + var(--aside) * 0.3)), transparent); }
  .stub > .paper { --corner: var(--space-gap); }
  /* Where the two meet there is half a hole on both sides. by hand: a soft edge as thin as a hair, so it does not look torn */
  .main > .paper[data-corner] { border-end-start-radius: 0; border-end-end-radius: 0; mask-image: radial-gradient(circle at 0 100%, transparent var(--hole), var(--canvas) var(--hair)), radial-gradient(circle at 100% 100%, transparent var(--hole), var(--canvas) var(--hair)); mask-composite: intersect; }
  .stub > .paper[data-corner] { border-start-start-radius: 0; border-start-end-radius: 0; mask-image: radial-gradient(circle at 0 0, transparent var(--hole), var(--canvas) var(--hair)), radial-gradient(circle at 100% 0, transparent var(--hole), var(--canvas) var(--hair)); mask-composite: intersect; }
  /* The holes someone tears it off along. */
  .main::after { content: ''; position: absolute; inset: auto var(--space-gap) 0; height: var(--size-line); background: repeating-linear-gradient(to right, var(--canvas) 0 var(--space-tight), transparent 0 var(--space-nest)); }
  .stub { transform-origin: top left; transform: translateY(calc(var(--near) * var(--space-tight))) rotate(calc(var(--near) * 0.008turn)); } /* by hand: loose, not gone */
  .said { position: relative; display: flex; align-items: center; gap: var(--space-nest); margin-inline: var(--space-gap); padding-block: var(--space-nest); }
  .when { flex: 1; width: 0; }
</style>
