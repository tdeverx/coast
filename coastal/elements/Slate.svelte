<!--
  Someone who makes films, as the board that is clapped before every shot: a picture of theirs on it, their name and how many there are. Pointed at, it opens, and pressed it claps shut.
  It answers like a `Card`, and the rest of its row steps back.
-->
<script lang="ts">
  import { useAnswer } from '../materials/answer.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Avatar from './Avatar.svelte';
  import { useNearby } from './nearby.svelte';
  import type { Face } from './note';
  import Text from './Text.svelte';
  let { who, line, art, onclick }: {
    who: Face;
    /** How many there are, or since when. */
    line?: string;
    /** A wide picture from one of them. */
    art: string;
    onclick?: () => void;
  } = $props();
  const { share } = useMotion(), answer = useAnswer(() => true, () => false), here = useNearby(undefined);
  const open = $derived(here.near && answer.steps < 3); // by hand: held down is three steps
</script>

<div class="slate" {@attach here.watch} {@attach share('--open', () => open, 'push')} {@attach share('--aside', () => here.aside, 'refocus')}>
  <span class="arm"><span class="stripes"></span></span>
  <span class="arm fixed"><span class="stripes"></span></span>
  <span class="board" data-corner><img src={art} alt="" draggable="false" /><span class="foot"></span></span>
  <div class="words"><Avatar {...who} /><span class="said"><Text lines={1}>{who.name}</Text>{#if line}<Text role="small" quiet lines={1}>{line}</Text>{/if}</span></div>
  <i></i>
  <button class="hit" type="button" aria-label={[who.name, line].filter(Boolean).join(', ')} {onclick} {@attach answer.watch}></button>
</div>

<style>
  /* by hand: how high an arm is, and how far the upper one stands open */
  .slate { --open: 0; --aside: 0; --tall: var(--outer-card, var(--size-card)); --arm: var(--size-icon); --long: calc((var(--tall) - 2 * var(--arm)) * 1.4); position: relative; display: grid; width: var(--long); height: var(--tall); grid-template-rows: var(--arm) var(--arm) minmax(0, 1fr); } /* by hand: as said above */
  .arm { position: relative; display: block; overflow: hidden; background: var(--canvas); transform-origin: left bottom; transform: rotate(calc(-0.045turn * var(--open) - 0.006turn)); } /* by hand: as said above */
  .arm.fixed { transform: none; }
  .stripes { --slant: 0.32turn; /* by hand: the slant of a real one */ position: absolute; inset: 0; background: repeating-linear-gradient(var(--slant), var(--ink) 0 var(--size-icon-large), var(--canvas) var(--size-icon-large) calc(2 * var(--size-icon-large))); } /* by hand: the slant of a real one */
  .fixed > .stripes { transform: scaleY(-1); }
  .board { --corner: var(--radius); --side: var(--tall); position: relative; display: block; overflow: hidden; background: var(--fill-quiet); }
  .board[data-corner] { border-start-start-radius: 0; border-start-end-radius: 0; }
  img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
  .foot { position: absolute; inset: auto 0 0; height: calc(var(--size-control) + 2 * var(--space-nest)); background: color-mix(in srgb, var(--ink) calc(0.16 * 100%), var(--canvas)); } /* by hand: slate, seen against a black page */
  .words { position: absolute; inset: auto var(--space-nest) var(--space-nest); display: flex; align-items: center; gap: var(--space-nest); }
  .said { flex: 1; min-width: 0; display: grid; }
  i { position: absolute; inset: calc(-1 * var(--space-gap)) 0 0; background: color-mix(in srgb, var(--canvas) calc(var(--aside) * 0.6 * 100%), transparent); pointer-events: none; } /* by hand: steps back as far as a card */
  .hit { position: absolute; inset: 0; padding: 0; border: 0; background: none; cursor: pointer; pointer-events: auto; }
</style>
