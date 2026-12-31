<!--
  One idea: its number and name, one large thing said about the title, one line under it, and under those the thing itself, from edge to edge.
  What is pointed at, pressed, or reached with the arrow keys says what it is in the same two lines, so nothing needs a label of its own.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Stack, Swap, Text, screen } from '../../../coastal';
  import { useMotion } from '../../../coastal/materials/linked.svelte';
  import { resized } from '../../../coastal/materials/resized';
  import type { Rect } from './draw';
  export type On = { w: number; h: number; box: Rect; phone: boolean; at?: number };
  let { no, name, needs, count = 0, tall = false, low = false, says, foot, svg, children }: {
    no: number; name: string;
    /** What Coast does not keep or fetch yet. Left out when all of it is there. */
    needs?: string;
    /** How many parts it has, for the arrow keys. */
    count?: number;
    /** Higher than the others. */
    tall?: boolean;
    /** Lower on a phone, for what is as wide as it is high at most. `half` for half of that. */
    low?: boolean | 'half';
    says: (at?: number) => { big: string; line: string };
    /** What it can be set to. */
    foot?: Snippet;
    /** Drawn as shapes, under what is in `children`. */
    svg?: Snippet<[On]>;
    children?: Snippet<[On]>;
  } = $props();
  const { share } = useMotion();
  let w = $state(0), h = $state(0), at = $state<number>(), seen = $state(false);
  const phone = $derived(screen.phone), said = $derived(says(at));
  const box = $derived({ x: phone ? 16 : 24, y: 0, w: w - (phone ? 32 : 48), h });
  const on = $derived<On>({ w, h, box, phone, at });
  const watch = (node: HTMLElement) => { const eye = new IntersectionObserver(([one]) => { if (one!.isIntersecting) { seen = true; eye.disconnect(); } }, { rootMargin: '0px 0px -20% 0px' }); eye.observe(node); return () => eye.disconnect(); };
  const find = (event: PointerEvent) => { const one = (event.target as Element).closest?.('[data-at]'); return one ? Number(one.getAttribute('data-at')) : undefined; };
  const keys = (event: KeyboardEvent) => { const by = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0; if (event.key === 'Escape') at = undefined; if (!by || !count || event.target !== event.currentTarget) return; event.preventDefault(); at = at === undefined ? (by > 0 ? 0 : count - 1) : (at + by + count) % count; };
</script>

<section id="idea-{no}" class="take" class:some={at !== undefined} {@attach watch} {@attach share('--out', () => seen, 'refocus')}>
  <div class="head"><span class="no"><Text as="h2" role="title">{no}. {name}</Text></span>{#if needs}<Text as="p" role="small" quiet lines={2}>{needs}</Text>{/if}</div>
  <div class="says" aria-live="polite"><Swap id="{said.big} {said.line}" what={said}>{#snippet children(now)}<Stack gap="nest"><Text as="h3" role="hero" counts>{now.big}</Text><Text as="p" lines={2}>{now.line}</Text></Stack>{/snippet}</Swap></div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (the arrow keys go through its parts, and what they are is said above) -->
  <div class="stage" class:tall class:low={low === true && phone} class:half={low === 'half' && phone} role="group" aria-label="{name}: {says().big}, {says().line}" tabindex={count ? 0 : undefined} onkeydown={keys} onpointermove={(event) => { if (event.pointerType !== 'touch') at = find(event); }} onpointerdown={(event) => { at = find(event); }} onpointerleave={(event) => { if (event.pointerType !== 'touch') at = undefined; }} {@attach (node) => resized(() => { w = node.clientWidth; h = node.clientHeight; }, node)}>
    {#if w && seen}{#if svg}<svg aria-hidden="true">{@render svg(on)}</svg>{/if}{@render children?.(on)}{/if}
  </div>
  {#if foot}<div class="foot"><Stack across gap="nest" center>{@render foot()}</Stack></div>{/if}
</section>

<style>
  .take { --out: 0; display: grid; gap: var(--space-gap); scroll-margin-top: calc(2 * var(--space-edge) + var(--size-control)); }
  .head { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--space-tight) var(--space-gap); margin-inline: var(--space-edge); }
  .no { opacity: var(--opacity-rest); }
  .says { margin-inline: var(--space-edge); }
  .stage { position: relative; overflow-x: clip; height: calc(var(--size-hero) * 0.72); outline-offset: calc(-1 * var(--size-line)); touch-action: pan-y; user-select: none; }
  .stage:focus-visible { outline: var(--size-line) solid var(--ink); }
  .tall { height: calc(var(--size-hero) * 0.88); }
  .low { height: calc(var(--size-hero) * 0.56); }
  .half { height: calc(var(--size-hero) * 0.4); }
  .foot { margin-inline: var(--space-edge); }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; font: var(--text-hero); }
  /* Whatever comes, comes one after the other, by its place in the row. */
  .stage :global(.comes) { --own: clamp(0, var(--out) * 2 - var(--n, 0), 1); opacity: calc(var(--own) * var(--strong, 1)); translate: 0 calc((1 - var(--own)) * var(--space-gap)); }
  .stage :global(.aside) { --strong: var(--opacity-off); }
  .stage :global(.quiet) { fill: var(--fill-quiet); }
  .stage :global(.ahead) { fill: var(--fill-ahead); }
  .stage :global(.shade) { fill: var(--fill-shade); }
  .stage :global(.ink) { fill: var(--ink); }
  .stage :global(.thread) { fill: none; stroke: var(--ink); stroke-width: var(--size-thread); stroke-linecap: round; stroke-linejoin: round; }
  .stage :global(.thread.off) { stroke: var(--fill-ahead); }
  .stage :global(.hair) { fill: none; stroke: var(--fill-ahead); stroke-width: var(--size-line); }
  .stage :global(.hit) { fill: transparent; }
</style>
