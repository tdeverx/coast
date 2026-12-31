<!--
  A number about something, drawn out of its own picture. One large thing is said about all of it, with one line under that.
  What is pointed at, pressed, or reached with the arrow keys says what it is in the same two lines, so nothing in the drawing needs a label of its own.
-->
<script lang="ts">
  import type { Component, Snippet } from 'svelte';
  import Block from '../graphs/Block.svelte';
  import Card from '../graphs/Card.svelte';
  import Dots from '../graphs/Dots.svelte';
  import Filled from '../graphs/Filled.svelte';
  import Flows from '../graphs/Flows.svelte';
  import type { As, Form, On, Tokens } from '../graphs/forms';
  import Gates from '../graphs/Gates.svelte';
  import Made from '../graphs/Made.svelte';
  import Marks from '../graphs/Marks.svelte';
  import Names from '../graphs/Names.svelte';
  import Nights from '../graphs/Nights.svelte';
  import Panels from '../graphs/Panels.svelte';
  import Printed from '../graphs/Printed.svelte';
  import Disc from '../graphs/Record.svelte';
  import Ridge from '../graphs/Ridge.svelte';
  import Road from '../graphs/Road.svelte';
  import Scores from '../graphs/Scores.svelte';
  import Wall from '../graphs/Wall.svelte';
  import Wave from '../graphs/Wave.svelte';
  import Within from '../graphs/Within.svelte';
  import Years from '../graphs/Years.svelte';
  import Stack from '../layout/Stack.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { nearScreen } from '../materials/near';
  import { pointed, whenStill } from '../materials/pointed';
  import { resized } from '../materials/resized';
  import Swap from '../materials/Swap.svelte';
  import { screen } from '../tokens/screen';
  import Text from './Text.svelte';
  let { name, form, foot }: {
    /** What it is about, for a screen reader. */
    name: string;
    /** What it says and what it is drawn as, with a part for everything that can be pointed at. The forms are under Use. */
    form: Form;
    /** What it can be set to, under it, like a `Segmented`. */
    foot?: Snippet;
  } = $props();
  const drawings: Record<As, unknown> = { years: Years, made: Made, within: Within, wall: Wall, nights: Nights, road: Road, record: Disc, names: Names, wave: Wave, dots: Dots, flows: Flows, block: Block, filled: Filled, card: Card, panels: Panels, printed: Printed, gates: Gates, scores: Scores, marks: Marks, ridge: Ridge };
  const Drawing = $derived(drawings[form.as] as Component<{ form: Form; on: On }>), many = $derived(form.parts.length);
  const { share } = useMotion();
  let w = $state(0), h = $state(0), picked = $state<number>(), keyed = $state(false), seen = $state(false), tokens = $state.raw<Tokens>();
  const names: Record<keyof Tokens, string> = { tight: 'space-tight', nest: 'space-nest', gap: 'space-gap', edge: 'space-edge', section: 'space-section', radius: 'radius', control: 'size-control', line: 'size-line' };
  const at = $derived(picked !== undefined && picked < many ? picked : undefined), said = $derived(at === undefined ? form.says : form.parts[at]!);
  const on = $derived<On | undefined>(tokens && { w, h, box: { x: tokens.edge, w: w - 2 * tokens.edge }, phone: screen.phone, at, tokens });
  const find = (event: Event) => { const one = (event.target as Element).closest?.('[data-at]'); return one ? Number(one.getAttribute('data-at')) : undefined; };
  let stage = $state<HTMLElement>(), off = () => {};
  /** What scrolls past under a hand that lies still is not pointed at. */
  const point = (event: PointerEvent) => { if (event.pointerType === 'touch') return; const next = find(event); off(); if (next !== at) off = whenStill(stage!, () => { keyed = false; picked = next; }); };
  const keys = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && at !== undefined) { event.stopPropagation(); picked = undefined; return; }
    const by = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!by || !many || event.target !== event.currentTarget) return;
    event.preventDefault(); keyed = true;
    picked = at === undefined ? (by > 0 ? 0 : many - 1) : (at + by + many) % many;
  };
  const size = (node: HTMLElement) => resized(() => { w = node.clientWidth; h = node.clientHeight; const all = getComputedStyle(node); tokens = Object.fromEntries(Object.entries(names).map(([name, token]) => [name, parseFloat(all.getPropertyValue(`--${token}`))])) as Tokens; }, node);
  const watch = (node: HTMLElement) => { const stop = nearScreen(node, (is) => { if (is) { seen = true; stop(); } }); return stop; };
  $effect(() => () => off());
</script>

<div class="graph" {@attach watch} {@attach share('--out', () => seen, 'refocus')}>
  <Swap id="{said.big} {said.line}" what={said} said={keyed}>{#snippet children(now)}<Stack gap="nest"><Text as="h3" role="hero" counts>{now.big}</Text><Text as="p" lines={2}>{now.line}</Text></Stack>{/snippet}</Swap>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events (the arrow keys go through its parts, and what they are is said above) -->
  <div class="stage" class:low={screen.phone && (form.as === 'record' || form.as === 'printed')} bind:this={stage} role="group" aria-label="{name}: {form.says.big}. {form.says.line}" tabindex={many ? 0 : undefined} onkeydown={keys} onpointermove={point} onclick={(event) => { keyed = false; picked = find(event); }} {@attach (node) => pointed(node, (is) => { if (!is) { off(); if (!keyed) picked = undefined; } })} {@attach size}>
    {#if on && w && seen}{#key form.as}<Drawing {form} {on} />{/key}{/if}
  </div>
  {#if foot}<Stack across center>{@render foot()}</Stack>{/if}
</div>

<style>
  .graph { --out: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-gap); }
  /* As wide as the page, out to its edges, for what goes on past them. by hand: it leaves room for its words and for the title of the row on one screen */
  .stage { --n: 0; --strong: 1; --aside: 0; position: relative; height: calc(var(--size-hero) * 0.8); margin-inline: calc(-1 * var(--space-edge)); overflow-x: clip; outline-offset: calc(-1 * var(--size-line)); touch-action: pan-x pan-y; user-select: none; -webkit-user-select: none; }
  .stage.low { height: calc(var(--size-hero) * 0.42); } /* by hand: what is as wide as it is high at most stands lower where it is narrow */
  .stage:focus-visible { outline: var(--size-line) solid var(--ink); }
  .stage :global(.shapes) { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  .stage :global(.large) { font: var(--text-hero); letter-spacing: var(--tracking-tight); }
  /* Whatever comes, comes one after the other, by its place in the row. by hand: the first is all there halfway, when the last begins. While another is pointed at it steps back as far as anything does */
  .stage :global(.comes) { --own: clamp(0, var(--out) * 2 - var(--n), 1); opacity: calc(var(--own) * var(--strong) * (100% - var(--aside) * var(--opacity-shade))); translate: 0 calc((1 - var(--own)) * var(--space-gap)); }
  .stage :global(.quiet) { fill: var(--fill-quiet); }
  .stage :global(.ahead) { fill: var(--fill-ahead); }
  .stage :global(.ink) { fill: var(--ink); }
  .stage :global(.thread) { fill: none; stroke: var(--ink); stroke-width: var(--size-thread); stroke-linecap: round; stroke-linejoin: round; }
  .stage :global(.thread.off) { stroke: var(--fill-ahead); }
  .stage :global(.hair) { fill: none; stroke: var(--fill-ahead); stroke-width: var(--size-line); }
  .stage :global(.hit) { fill: transparent; }
</style>
