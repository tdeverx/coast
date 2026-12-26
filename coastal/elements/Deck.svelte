<!--
  Several pictures as one thing to open: a collection as a pile that fans out, two films as one evening, or an album as a sleeve with its record in it.
  It answers like a `Card`, and the rest of its row steps back.
-->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { useMotion } from '../materials/linked.svelte';
  import { pointed } from '../materials/pointed';
  import { useAnswer } from '../materials/answer.svelte';
  import Look from './Look.svelte';
  import Media from './Media.svelte';
  import Text from './Text.svelte';
  let { name, line, arts, as = 'pile', aside = false, onclick, onpoint }: {
    name: string;
    line?: string;
    /** The front one first. A pile shows three, a pair two, a record one. */
    arts: string[];
    as?: 'pile' | 'pair' | 'record';
    /** Another one beside it is pointed at. */
    aside?: boolean;
    onclick?: () => void;
    /** The pointer or the keyboard comes to it, or leaves. */
    onpoint?: (is: boolean) => void;
  } = $props();
  const { share } = useMotion(), answer = useAnswer(() => true, () => false);
  let over = $state(false), at = $state(false);
  const near = $derived(over || at), held = $derived(answer.steps > 2);
  $effect(() => { onpoint?.(near); });
  const watch: Attachment<HTMLElement> = (node) => {
    const stop = pointed(node, (is) => { over = is; }), off = new AbortController(), { signal } = off;
    node.addEventListener('focusin', (event) => { at = (event.target as Element).matches(':focus-visible'); }, { signal });
    node.addEventListener('focusout', () => queueMicrotask(() => { if (!signal.aborted) at = false; }), { signal });
    return () => { stop(); off.abort(); };
  };
</script>

<div class="deck" data-as={as} {@attach watch} {@attach share('--near', () => near, 'push')}>
  <div class="body">
    {#if as === 'pile'}
      {#if arts[2]}<span class="behind right"><Look look="stage" {aside}><Media art={arts[2]} name="" /></Look></span>{/if}
      {#if arts[1]}<span class="behind left"><Look look="stage" {aside}><Media art={arts[1]} name="" /></Look></span>{/if}
      <Look look="stage" {near} {held} {aside}><Media art={arts[0]} name="" /></Look>
    {:else if as === 'record'}
      <span class="disc"><span class="grooves"></span><span class="label"><img src={arts[0]} alt="" draggable="false" /></span></span>
      <Look look="stage" shape="square" {near} {held} {aside}><Media art={arts[0]} name="" shape="square" /></Look>
    {:else}
      <Look look="stage" shape="wide" {near} {held} {aside}><span class="both" data-corner><span class="half first"><img src={arts[0]} alt="" draggable="false" /></span><span class="half then"><img src={arts[1]} alt="" draggable="false" /></span></span></Look>
    {/if}
    <button class="hit" type="button" data-corner aria-label={[name, line].filter(Boolean).join(', ')} {onclick} {@attach answer.watch}></button>
  </div>
  <div class="words"><Text lines={1}>{name}</Text>{#if line}<Text role="small" quiet lines={1}>{line}</Text>{/if}</div>
</div>

<style>
  .deck { --near: 0; --tall: var(--outer-card, var(--size-card)); display: grid; gap: var(--space-nest); }
  .body { position: relative; width: max-content; }
  .hit { --corner: var(--radius); --side: var(--tall); position: absolute; inset: 0; padding: 0; border: 0; background: none; cursor: pointer; pointer-events: auto; }
  .words { width: 0; min-width: 100%; }

  /* A pile lies a little askew. Pointed at it opens like a hand of cards, round the foot of the front one. by hand: far enough to see what the others are */
  [data-as='pile'] { padding-block: var(--space-nest) 0; margin-inline: var(--space-gap); }
  .behind { position: absolute; inset: 0; transform-origin: bottom; }
  .left { transform: translateX(calc(-1 * (var(--space-nest) + var(--near) * var(--space-gap)))) rotate(calc(-0.008turn - var(--near) * 0.022turn)); }
  .right { transform: translateX(calc(var(--space-nest) + var(--near) * var(--space-gap))) rotate(calc(0.008turn + var(--near) * 0.022turn)); }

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
