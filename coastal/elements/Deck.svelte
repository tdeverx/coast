<!--
  Several pictures as one thing to open: a collection as a pile that fans out, as many as there are left as a pile that is as thick, two films as one evening, someone with what they are in, or an album as a sleeve with its record in it.
  It answers like a `Card`, and the rest of its row steps back. Its name stands under it, since it is the name of none of the pictures.
-->
<script lang="ts">
  import { useMotion } from '../materials/linked.svelte';
  import { useAnswer } from '../materials/answer.svelte';
  import Look from './Look.svelte';
  import Media from './Media.svelte';
  import { useNearby } from './nearby.svelte';
  import { gone } from './gone';
  import Text from './Text.svelte';
  let { name, line, arts, as = 'pile', many = 1, onclick, onpoint }: {
    name: string;
    line?: string;
    /** The front one first. A `pile` shows three, a `pair` two, a `record` one. Someone's own picture comes first in `person`, then two of what they are in. A `stack` goes round through all it gets. */
    arts: string[];
    as?: 'pile' | 'stack' | 'pair' | 'person' | 'record';
    /** How many lie in a `stack`. Above twelve it gets no thicker. */
    many?: number;
    onclick?: () => void;
    /** The pointer or the keyboard comes to it, or leaves. */
    onpoint?: (is: boolean) => void;
  } = $props();
  const { share } = useMotion(), answer = useAnswer(() => true, () => false), here = useNearby(() => onpoint);
  const near = $derived(here.near), aside = $derived(here.aside), held = $derived(answer.steps > 2);
  /** Those under the front one, the lowest first. by hand: as many as still fit over a card */
  const under = $derived(Array.from({ length: Math.min(12, many) - 1 }, (_, i, all = Math.min(12, many) - 1) => all - i));
  const put = (name: '--deep' | '--thick', much: number) => (node: HTMLElement) => { node.style.setProperty(name, String(much)); };
</script>

<div class="deck" data-as={as} {@attach put('--thick', as === 'stack' ? under.length : 0)} {@attach here.watch} {@attach share('--near', () => near, 'push')}>
  <div class="body">
    {#if as === 'pile'}
      {#if arts[2]}<span class="behind right"><Look {aside}><Media art={arts[2]} name="" /></Look></span>{/if}
      {#if arts[1]}<span class="behind left"><Look {aside}><Media art={arts[1]} name="" /></Look></span>{/if}
      <Look {near} {held} {aside}><Media art={arts[0]} name="" /></Look>
    {:else if as === 'stack'}
      {#each under as i (i)}<span class="under" {@attach put('--deep', i)}><Look {aside}><Media art={arts[i % arts.length]} name="" /></Look></span>{/each}
      <Look {near} {held} {aside}><Media art={arts[0]} name="" /></Look>
    {:else if as === 'person'}
      {#if arts[1]}<span class="film before"><Look {aside}><Media art={arts[1]} name="" /></Look></span>{/if}
      {#if arts[2]}<span class="film after"><Look {aside}><Media art={arts[2]} name="" /></Look></span>{/if}
      <span class="face"><Look shape="circle" {near} {held} {aside}><Media art={arts[0]} {name} shape="circle" /></Look></span>
    {:else if as === 'record'}
      <span class="disc"><span class="grooves"></span><span class="label"><img src={arts[0]} alt="" draggable="false" onerror={gone} /></span></span>
      <Look shape="square" {near} {held} {aside}><Media art={arts[0]} name="" shape="square" /></Look>
    {:else}
      <Look shape="wide" {near} {held} {aside}><span class="both" data-corner><span class="half first"><img src={arts[0]} alt="" draggable="false" onerror={gone} /></span><span class="half then"><img src={arts[1]} alt="" draggable="false" onerror={gone} /></span></span></Look>
    {/if}
    <button class="hit" type="button" data-corner aria-label={[name, line].filter(Boolean).join(', ')} {onclick} {@attach answer.watch}></button>
  </div>
  <div class="words"><Text lines={1}>{name}</Text>{#if line}<Text role="small" quiet lines={1}>{line}</Text>{/if}</div>
</div>

<style>
  .deck { --near: 0; --thick: 0; --tall: var(--outer-card, var(--size-card)); display: grid; gap: var(--space-nest); }
  .body { position: relative; width: max-content; }
  .hit { --corner: var(--radius); --side: var(--tall); position: absolute; inset: 0; padding: 0; border: 0; background: none; cursor: pointer; pointer-events: auto; }
  .words { width: 0; min-width: 100%; }

  /* A pile lies a little askew. Pointed at it opens like a hand of cards, round the foot of the front one. by hand: far enough to see what the others are */
  [data-as='pile'] { padding-block: var(--space-nest) 0; margin-inline: var(--space-gap); }
  /* They lie over what is next to it, and only the front one is pressed. */
  .behind, .film, .disc { pointer-events: none; }
  .behind { position: absolute; inset: 0; transform-origin: bottom; }
  .left { transform: translateX(calc(-1 * (var(--space-nest) + var(--near) * var(--space-gap)))) rotate(calc(-0.008turn - var(--near) * 0.022turn)); }
  .right { transform: translateX(calc(var(--space-nest) + var(--near) * var(--space-gap))) rotate(calc(0.008turn + var(--near) * 0.022turn)); }

  /* Each one lies a line higher and further back, so the pile is as thick as there are many. Pointed at, there is a little air between them. */
  [data-as='stack'] { padding-block-start: calc(var(--thick) * var(--space-tight)); margin-inline-end: var(--space-gap); }
  .under { --deep: 1; --step: calc(var(--space-tight) * (1 + 0.4 * var(--near))); position: absolute; inset: 0; transform: translate(calc(var(--deep) * var(--step) / 2), calc(-1 * var(--deep) * var(--step))); } /* by hand: how much air */

  /* The face stands on the foot, and the films lean out behind it. by hand: how large each is, and how far they lean */
  [data-as='person'] > .body { width: calc(var(--tall) * 1.1); height: var(--tall); } /* by hand: as said above */
  [data-as='person'] > .words { text-align: center; }
  .face { --outer-card: calc(var(--tall) * 0.6); position: absolute; left: calc(100% / 2); bottom: 0; translate: calc(-100% / 2); } /* by hand: as said above */
  .film { --outer-card: calc(var(--tall) * 0.82); position: absolute; top: calc(var(--tall) * 0.03); left: calc(100% / 2); margin-inline-start: calc(var(--outer-card) / -3); transform-origin: bottom; } /* by hand: as said above */
  .before { transform: translateX(calc(-0.2 * var(--tall) - var(--near) * var(--space-nest))) rotate(calc(-0.015turn - var(--near) * 0.02turn)); } /* by hand: as said above */
  .after { transform: translateX(calc(0.2 * var(--tall) + var(--near) * var(--space-nest))) rotate(calc(0.015turn + var(--near) * 0.02turn)); } /* by hand: as said above */

  /* The record rolls out of its sleeve, so it turns as far as it goes. by hand: a fifth of it is always out, half at most */
  [data-as='record'] { padding-block: 0; margin-inline-end: calc(var(--tall) * 0.42); }
  .disc { --out: calc(0.2 + 0.22 * var(--near)); position: absolute; inset: calc(var(--space-nest) / 2); border-radius: var(--radius-round); background: var(--canvas); transform: translateX(calc(var(--tall) * var(--out))) rotate(calc(var(--near) * 0.14turn)); } /* by hand: as said above */
  .grooves { position: absolute; inset: 0; border-radius: var(--radius-round); background: conic-gradient(var(--fill-quiet), transparent, var(--fill-quiet), transparent, var(--fill-quiet)), repeating-radial-gradient(var(--fill-quiet) 0, transparent var(--size-line), var(--fill-quiet) var(--space-tight)); }
  .label { position: absolute; inset: 0; margin: auto; width: calc(100% / 3); height: calc(100% / 3); border-radius: var(--radius-round); overflow: hidden; } /* by hand: the label of a real one */

  /* Two pictures in one frame, cut on a slant. The one pointed at gives neither more room: they are one evening. by hand: how far the cut leans */
  .both { --corner: var(--radius); --side: var(--tall); position: relative; display: block; height: var(--tall); aspect-ratio: var(--shape-wide); overflow: hidden; }
  .half { position: absolute; inset: 0; }
  .first { right: calc(100% * 0.42); clip-path: polygon(0 0, 100% 0, calc(100% * 0.72) 100%, 0 100%); } /* by hand: the same cut */
  .then { left: calc(100% * 0.42); clip-path: polygon(calc(100% * 0.28 + var(--space-tight)) 0, 100% 0, 100% 100%, var(--space-tight) 100%); } /* by hand: the same cut */
  img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
</style>
