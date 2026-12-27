<!--
  What a title won, for the one `Card` in it: the light of the stage falls on it, or everything it won hangs under it and swings when it is pointed at.
  It is only what stands round the card. The card stays the same card.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { useNearby } from './nearby.svelte';
  import Icon from './Icon.svelte';
  let { won = false, many = 0, children }: {
    /** The light is on it while nobody points at another one. */
    won?: boolean;
    /** How many hang under it, in place of the light. Above eight they are no longer counted by eye, so say it in the line too. */
    many?: number;
    /** The `Card`. */
    children: Snippet;
  } = $props();
  const { share } = useMotion(), here = useNearby(undefined, true);
  /** by hand: as many as fit under a poster */
  const most = 8;
  const hung = $derived(Array.from({ length: Math.min(most, many) }, (_, i) => i));
  const put = (values: Record<string, number>) => (node: HTMLElement) => { for (const [name, much] of Object.entries(values)) node.style.setProperty(name, String(much)); };
</script>

<div class="prize" class:stage={!many} {@attach here.watch} {@attach share('--near', () => here.near, 'push')} {@attach share('--lit', () => here.near || (won && !here.aside), 'push')} {@attach share('--aside', () => here.aside, 'refocus')}>
  <div class="card">{@render children()}</div>
  {#if !many}<span class="dark" data-corner></span><span class="light"></span>{/if}
  {#if many}<div class="hung" {@attach put({ '--many': hung.length })}>{#each hung as i (i)}<span class="medal" {@attach put({ '--at': i, '--way': i % 2 ? 1 : -1 })}><span class="ribbon"></span><span class="disc"><Icon name="star" size="small" on /></span></span>{/each}<i></i></div>{/if}
</div>

<style>
  .prize { --near: 0; --lit: 0; --aside: 0; position: relative; display: grid; }
  .stage { padding-block-start: var(--width-least); }
  .card { position: relative; }
  .dark { position: absolute; inset: var(--width-least) 0 auto; height: var(--outer-card, var(--size-card)); --corner: var(--radius); --side: var(--outer-card, var(--size-card)); background: color-mix(in srgb, var(--canvas) calc((1 - var(--lit)) * (1 - var(--aside)) * 0.45 * 100%), transparent); pointer-events: none; } /* by hand: the others stand out of the light */
  /* It comes from one lamp above, soft at its sides, and is gone where it lands. by hand: how wide it is, and how bright */
  .light { --beam: color-mix(in srgb, var(--ink) calc(var(--lit) * 0.6 * 100%), transparent); position: absolute; inset: calc(-1 * var(--space-gap)) calc(-1 * var(--space-nest)) auto; height: calc(var(--space-gap) + var(--width-least) + var(--outer-card, var(--size-card))); background: conic-gradient(from 0.44turn at center calc(-1 * var(--size-control)), transparent, var(--beam) 0.04turn 0.08turn, transparent 0.12turn); mask-image: linear-gradient(var(--canvas), transparent); pointer-events: none; } /* by hand: as said above */

  .hung { --many: 1; position: relative; display: flex; justify-content: center; height: calc(var(--size-control) + var(--space-nest)); }
  .medal { --at: 0; --way: 1; flex: none; width: var(--size-icon); display: grid; justify-items: center; align-content: start; transform-origin: top; transform: rotate(calc(var(--way) * var(--near) * 0.03turn)); } /* by hand: how far it swings */
  .ribbon { width: var(--space-nest); height: var(--size-icon); background: linear-gradient(to right, var(--ink) calc(0.33 * 100%), var(--fill-shade) calc(0.33 * 100%) calc(0.67 * 100%), var(--ink) calc(0.67 * 100%)); } /* by hand: three stripes */
  .disc { --shine: color-mix(in srgb, var(--warning) calc(0.5 * 100%), var(--ink)); display: grid; place-content: center; width: var(--size-icon); height: var(--size-icon); border-radius: var(--radius-round); color: var(--canvas); background: conic-gradient(var(--warning), var(--shine), var(--warning), var(--shine), var(--warning)); } /* by hand: metal catches the light twice */
  i { position: absolute; inset: 0; background: color-mix(in srgb, var(--canvas) calc(var(--aside) * 0.6 * 100%), transparent); } /* by hand: steps back as far as a card */
</style>
