<!--
  Someone who makes films, as the board that is clapped before every shot, with a few of their films on it. Its ground is a picture of theirs, blurred, like the paper of a `Stub`. Pointed at, it opens, and pressed on their name it claps shut.
  The cards on it stay the same cards, and answer as they do anywhere.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useAnswer } from '../materials/answer.svelte';
  import Blurred from '../materials/Blurred.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Avatar from './Avatar.svelte';
  import { useNearby } from './nearby.svelte';
  import type { Face } from './note';
  import Text from './Text.svelte';
  let { who, line, art, onclick, children }: {
    who: Face;
    /** How many there are, or since when. */
    line?: string;
    /** What its ground is made of: a picture from one of them. */
    art?: string;
    /** Their name is pressed. */
    onclick?: () => void;
    /** A few `Card`s of theirs. */
    children: Snippet;
  } = $props();
  const { share } = useMotion(), answer = useAnswer(() => true, () => false), here = useNearby(undefined, true);
  const open = $derived(here.near && answer.steps < 3); // by hand: held down is three steps
</script>

<div class="slate" {@attach here.watch} {@attach share('--open', () => open, 'push')} {@attach share('--aside', () => here.aside, 'refocus')}>
  <span class="arm" data-corner><span class="stripes"></span></span>
  <span class="arm fixed"><span class="stripes"></span></span>
  <div class="board"><span class="ground" data-corner>{#if art}<Blurred {art} paper />{/if}</span>
    <div class="cards">{@render children()}</div>
    <button class="who" type="button" data-corner aria-label={[who.name, line].filter(Boolean).join(', ')} {onclick} {@attach answer.watch}><Avatar {...who} /><span class="said"><Text lines={1}>{who.name}</Text>{#if line}<Text role="small" quiet lines={1}>{line}</Text>{/if}</span></button>
  </div>
</div>

<style>
  /* Above it is room for the arm to open. by hand: it steps back as far as a card */
  .slate { --open: 0; --aside: 0; --arm: var(--size-icon); --share: calc(1 - var(--aside) * 0.6); position: relative; width: max-content; padding-block-start: var(--space-edge); }
  .arm { position: relative; display: block; height: var(--arm); overflow: hidden; background: var(--canvas); transform-origin: left bottom; transform: rotate(calc(-0.01turn * var(--open) - 0.002turn)); --seen: color-mix(in srgb, var(--canvas) calc(var(--share) * 100%), transparent); mask-image: linear-gradient(var(--seen), var(--seen)); } /* by hand: how far it stands open */
  .arm[data-corner] { --corner: var(--space-nest); --side: var(--arm); border-end-start-radius: 0; border-end-end-radius: 0; }
  .arm.fixed { transform: none; }
  .stripes { --slant: 0.32turn; /* by hand: the slant of a real one */ position: absolute; inset: 0; background: repeating-linear-gradient(var(--slant), var(--ink) 0 var(--size-icon-large), var(--canvas) var(--size-icon-large) calc(2 * var(--size-icon-large))); }
  .fixed > .stripes { transform: scaleY(-1); }
  .board { position: relative; padding-block: var(--space-nest); display: grid; gap: var(--space-nest); }
  .board > :not(.ground) { margin-inline: var(--space-nest); }
  /* The cards have the nested gap round them, so its corner runs along with theirs. */
  .ground { --corner: calc(var(--radius) + var(--space-nest)); --side: var(--size-card); position: absolute; inset: 0; overflow: hidden; background: var(--fill-quiet); }
  .ground[data-corner] { border-start-start-radius: 0; border-start-end-radius: 0; }
  .cards { position: relative; display: flex; gap: var(--space-nest); }
  .who { position: relative; display: flex; align-items: center; gap: var(--space-nest); padding: 0; border: 0; background: none; text-align: start; color: inherit; cursor: pointer; pointer-events: auto; }
  .said { flex: 1; min-width: 0; display: grid; }
</style>
