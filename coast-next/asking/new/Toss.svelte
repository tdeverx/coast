<!-- Concept piece, not in the kit: one thing on top of the next, to throw right for a yes or left for a no. -->
<script lang="ts" generics="T extends { id: string }">
  import type { Snippet } from 'svelte';
  import { taken } from './hand';
  let { all, children, onyes, onno }: { all: T[]; children: Snippet<[one: T]>; onyes: (one: T) => void; onno: (one: T) => void } = $props();
  let gone = $state<Record<string, 1 | -1>>({});
  export const toss = (way: 1 | -1) => { const one = all[0]; if (!one || gone[one.id]) return false; gone[one.id] = way; setTimeout(() => (way > 0 ? onyes : onno)(one), 320); return true; };
</script>

<div class="pile">
  {#each all.slice(0, 3) as one, i (one.id)}
    <div class="one" style:--i={i} style:z-index={3 - i} inert={i > 0} data-gone={gone[one.id]} {@attach i === 0 && taken('x', 96, toss)}>{@render children(one)}</div>
  {/each}
</div>

<style>
  .pile { display: grid; padding-bottom: calc(2 * var(--space-gap)); }
  .one { --by: 0; display: grid; justify-content: center; grid-area: 1 / 1; touch-action: pan-y; user-select: none; -webkit-user-select: none; opacity: calc(1 - max(var(--by), -1 * var(--by)) / 260); cursor: grab; transform-origin: bottom center; transform: translate(calc(var(--by) * 1px), calc(var(--i) * var(--space-gap))) scale(calc(1 - var(--i) * 0.06)) rotate(calc(var(--by) * 0.0002turn)); filter: brightness(calc(1 - var(--i) * 0.35)); transition: transform var(--motion), filter var(--motion); }
  .one:global([data-held]) { transition: none; cursor: grabbing; }
  .one[data-gone='1'] { transform: translateX(120%) rotate(0.05turn); opacity: 0; transition: transform 320ms, opacity 320ms; }
  .one[data-gone='-1'] { transform: translateX(-120%) rotate(-0.05turn); opacity: 0; transition: transform 320ms, opacity 320ms; }
  @media (prefers-reduced-motion: reduce) { .one { transition: none !important; } }
</style>
