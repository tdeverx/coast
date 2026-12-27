<!--
  A crate of records to go through by hand. The one in front stands upright, the ones behind look out over it, and what someone has gone past lies tipped over in front. Drag, flick, press one behind, or use the arrow keys.
-->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { useAnswer } from '../materials/answer.svelte';
  import { resized } from '../materials/resized';
  import Swap from '../materials/Swap.svelte';
  import { useTurning } from '../materials/turning.svelte';
  import { gone } from './gone';
  import Text from './Text.svelte';
  type Sleeve = { id: string; name: string; line?: string; art: string };
  let { label, sleeves, at = $bindable(0), onopen, children }: {
    /** What is in it, for a screen reader. */
    label: string;
    sleeves: Sleeve[];
    /** Which one stands in front, counted from 0. */
    at?: number;
    /** A press on the one in front. */
    onopen?: (sleeve: Sleeve) => void;
    /** What to do with the one in front: a few `Button`s. */
    children?: Snippet<[sleeve: Sleeve]>;
  } = $props();
  const answer = useAnswer(() => true, () => false);
  const nodes: HTMLElement[] = $state([]);
  let step = 1;
  /** by hand: how many look out behind, how much further back each stands and how much higher it looks out, in parts of a sleeve, and how far one tips over */
  const BEHIND = 7, BACK = 0.2, HIGHER = 0.085, TIPS = -82;
  const put = () => {
    const { value } = turn;
    nodes.forEach((node, i) => {
      if (!node) return;
      const far = i - value, behind = Math.max(0, far), over = Math.min(1, Math.max(0, -far));
      const there = far < BEHIND && far > -1;
      node.style.visibility = there ? '' : 'hidden';
      if (!there) return;
      node.style.transform = `translate3d(0, ${(-behind * HIGHER * 100).toFixed(2)}%, 0) translateZ(${(-behind * BACK * step).toFixed(1)}px) rotateX(${(over * TIPS).toFixed(2)}deg)`;
      node.style.setProperty('--dark', Math.min(1, Math.max(behind / BEHIND, over)).toFixed(3)); // One that tips over is gone by the time it lies there, so nothing is over the words.
    });
  };
  const turn = useTurning({ start: untrack(() => at), count: () => sleeves.length, size: () => step / 3, write: put, lands: (to) => { at = to; } }); // by hand: a third of a sleeve goes on by one
  $effect(() => { const to = at; untrack(() => { if (Math.round(turn.value) !== to) turn.to(to); }); });
  $effect(() => { void sleeves.length; void nodes.length; untrack(put); });
  const size: Attachment<HTMLElement> = (node) => resized(() => { step = node.clientHeight || 1; put(); }, node);
  const key = (event: KeyboardEvent) => { const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key]; if (by) { event.preventDefault(); event.stopPropagation(); turn.by(by); } };
  let far = 0;
  const wheel: Attachment<HTMLElement> = (node) => {
    const hear = (event: WheelEvent) => { if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return; event.preventDefault(); far += event.deltaX; const by = Math.trunc(far / (step / 6)); if (by) { far -= by * (step / 6); turn.by(by); } }; // by hand: a sixth of a sleeve is one on
    node.addEventListener('wheel', hear, { passive: false });
    return () => node.removeEventListener('wheel', hear);
  };
  /** Which of those in sight is under the pointer: they lie over each other, so only what looks out of one counts. */
  const press = (event: MouseEvent) => {
    if (turn.dragged) return;
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    if (event.detail && event.clientY < box.top + box.height - step) return turn.by(Math.max(1, Math.min(BEHIND, Math.ceil((box.top + box.height - step - event.clientY) / (HIGHER * step * 0.6))))); // by hand: they look out less the further back they stand
    onopen?.(sleeves[at]!);
  };
</script>

<div class="crate">
  <div class="hold">
    <div class="sleeves" {@attach size}>{#each sleeves as one, i (one.id)}<span class="sleeve" bind:this={nodes[i]}><span class="face" data-corner><img src={one.art} alt="" draggable="false" loading="lazy" onerror={gone} /><span class="dim"></span></span></span>{/each}</div>
    <button class="hit" type="button" aria-label={`${label}: ${sleeves[at]?.name}, ${sleeves[at]?.line ?? ''}`} onclick={press} onkeydown={key} onpointerdown={turn.down} onpointermove={turn.move} onpointerup={turn.up} onpointercancel={turn.up} {@attach answer.watch} {@attach wheel}></button>
  </div>
  <div class="words"><Swap fit="high" id={sleeves[at]?.id} what={sleeves[at]}>{#snippet children(one)}<div class="says"><Text role="long" lines={1}>{one.name}</Text>{#if one.line}<Text quiet lines={1}>{one.line}</Text>{/if}</div>{/snippet}</Swap></div>
  {#if children && sleeves[at]}<div class="does">{@render children(sleeves[at])}</div>{/if}
</div>

<style>
  .crate { display: grid; justify-items: center; gap: var(--space-gap); width: 100%; }
  /* by hand: what looks out over the front one takes a third of its height again */
  .hold { --sleeve: min(var(--size-panel), 100vw - 4 * var(--space-edge)); position: relative; width: min(100%, var(--width-wide)); height: calc(var(--sleeve) * 1.38); perspective: calc(var(--sleeve) * 3); perspective-origin: calc(100% / 2) calc(100% / 5); } /* by hand: as said above, and someone stands over it a little */
  .sleeves { position: absolute; left: calc(100% / 2 - var(--sleeve) / 2); bottom: 0; width: var(--sleeve); height: var(--sleeve); transform-style: preserve-3d; } /* by hand: in the middle */
  .sleeve { --dark: 0; position: absolute; inset: 0; transform-origin: bottom; }
  .face { --corner: var(--space-nest); --side: var(--sleeve); position: absolute; inset: 0; overflow: hidden; }
  img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
  .dim { --much: calc(var(--dark) * 100%); position: absolute; inset: 0; background: color-mix(in srgb, var(--canvas) var(--much), transparent); }
  .hit { position: absolute; inset: 0; padding: 0; border: 0; background: none; cursor: pointer; touch-action: pan-y; pointer-events: auto; }
  .words { width: min(100%, var(--width-read)); text-align: center; }
  .says { display: grid; gap: var(--space-tight); }
  .does { display: flex; align-items: center; gap: var(--space-gap); min-height: var(--size-control); }
</style>
