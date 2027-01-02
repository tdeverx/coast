<!--
  Where a drawing stands. It gives a drawing of the kit what a `Graph` gives it: its size, the kit's distances, and which part is pointed at.
  Apart from `Graph` because there the large words are its own, and here they are those of the whole page.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { On, Tokens } from '../../../coastal/graphs/forms';
  import { screen } from '../../../coastal';
  import { useMotion } from '../../../coastal/materials/linked.svelte';
  import { resized } from '../../../coastal/materials/resized';
  let { label, at = $bindable(), count = 0, full = false, onpick, children }: { label: string; at?: number; /** How many parts the arrow keys go through. */ count?: number; /** As large as the page. */ full?: boolean; onpick?: (at: number | undefined) => void; children: Snippet<[On]> } = $props();
  const { share } = useMotion();
  let w = $state(0), h = $state(0), seen = $state(false), tokens = $state.raw<Tokens>();
  const names: Record<keyof Tokens, string> = { tight: 'space-tight', nest: 'space-nest', gap: 'space-gap', edge: 'space-edge', section: 'space-section', radius: 'radius', control: 'size-control', line: 'size-line' };
  const on = $derived<On | undefined>(tokens && { w, h, box: { x: tokens.edge, w: w - 2 * tokens.edge }, phone: screen.phone, at, tokens });
  const find = (event: Event) => { const one = (event.target as Element).closest?.('[data-at]'); return one ? Number(one.getAttribute('data-at')) : undefined; };
  const keys = (event: KeyboardEvent) => {
    if (event.key === 'Escape') { at = undefined; return; }
    if (event.key === 'Enter' && at !== undefined) { onpick?.(at); return; }
    const by = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!by || !count) return;
    event.preventDefault(); at = at === undefined ? (by > 0 ? 0 : count - 1) : (at + by + count) % count;
  };
  $effect(() => { const wait = requestAnimationFrame(() => { seen = true; }); return () => cancelAnimationFrame(wait); });
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (the arrow keys go through its parts, and what they are is said above) -->
<div class="stand" class:full role="group" aria-label={label} tabindex={count ? 0 : undefined} onkeydown={keys} onpointermove={(event) => { if (event.pointerType !== 'touch') at = find(event); }} onpointerleave={(event) => { if (event.pointerType !== 'touch') at = undefined; }} onclick={(event) => { const one = find(event); at = one; onpick?.(one); }} {@attach share('--out', () => seen, 'refocus')} {@attach (node) => resized(() => { w = node.clientWidth; h = node.clientHeight; const all = getComputedStyle(node); tokens = Object.fromEntries(Object.entries(names).map(([name, token]) => [name, parseFloat(all.getPropertyValue(`--${token}`))])) as Tokens; }, node)}>{#if on && w}{@render children(on)}{/if}</div>

<style>
  .stand { --out: 0; --n: 0; --strong: 1; --aside: 0; position: relative; height: 100%; overflow-x: clip; outline-offset: calc(-1 * var(--size-line)); touch-action: pan-x pan-y; user-select: none; -webkit-user-select: none; }
  .full { position: absolute; inset: 0; }
  .stand:focus-visible { outline: var(--size-line) solid var(--ink); }
  .stand :global(.shapes) { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  .stand :global(.large) { font: var(--text-hero); letter-spacing: var(--tracking-tight); }
  .stand :global(.comes) { --own: clamp(0, var(--out) * 2 - var(--n), 1); opacity: calc(var(--own) * var(--strong) * (100% - var(--aside) * var(--opacity-shade))); translate: 0 calc((1 - var(--own)) * var(--space-gap)); }
  .stand :global(.quiet) { fill: var(--fill-quiet); }
  .stand :global(.ahead) { fill: var(--fill-ahead); }
  .stand :global(.ink) { fill: var(--ink); }
  .stand :global(.hair) { fill: none; stroke: var(--fill-ahead); stroke-width: var(--size-line); }
  .stand :global(.hit) { fill: transparent; }
</style>
