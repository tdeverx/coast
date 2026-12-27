<!--
  A comic one panel at a time. The whole of it lies on one long table, page beside page, and what someone sees goes over it from panel to panel. What is round the panel is dark. `whole` steps back to the page.
  A press on the right half goes on, on the left half back.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { useAnswer } from '../materials/answer.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { resized } from '../materials/resized';
  import { useSpring } from '../materials/spring';
  import { fitted, holeIn, stepsOf, type ComicPage, type Rect } from './panels';
  let { label, pages, at = $bindable(0), whole = false }: {
    label: string;
    /** Each with its picture, how large that is, and where its panels are on it in the order they are read, in the px of that picture. A page without panels is one itself. */
    pages: ComicPage[];
    /** Which step it is at, counted from 0 over all the pages. See `stepsOf`. */
    at?: number;
    /** The page instead of one panel. */
    whole?: boolean;
  } = $props();
  const { share } = useMotion(), answer = useAnswer(() => true, () => false), steps = $derived(stepsOf(pages));
  const now = $derived(steps[Math.min(at, steps.length - 1)]!), page = $derived(now.page);
  let view = $state.raw({ wide: 0, high: 0, free: 0 }), table = $state<HTMLElement>(), dark = $state<HTMLElement>();
  /** What is looked at, on the table. */
  const aim = $derived<Rect>(whole ? { ...now.place, x: now.left, y: 0, wide: pages[page]!.wide, high: pages[page]!.high } : now.place);
  let from: Rect | undefined, to: Rect | undefined;
  const way = useSpring('push', 1, () => draw());
  const between = (): Rect | undefined => { if (!from || !to) return to; const { value } = way, mix = (key: keyof Rect) => from![key] + (to![key] - from![key]) * value; return { x: mix('x'), y: mix('y'), wide: mix('wide'), high: mix('high') }; };
  function draw() {
    const rect = between();
    if (!rect || !table || !dark || !view.wide) return;
    const { scale, x, y } = fitted(rect, view);
    table.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${scale.toFixed(5)})`;
    dark.style.clipPath = holeIn({ x: x + rect.x * scale, y: y + rect.y * scale, wide: rect.wide * scale, high: rect.high * scale }, view);
  }
  $effect(() => { const next = aim; untrack(() => { from = between(); to = next; if (!from) return draw(); way.at(0); way.to(1); }); });
  $effect(() => () => way.stop());
  const size: Attachment<HTMLElement> = (node) => resized(() => { const free = parseFloat(getComputedStyle(node).getPropertyValue('scroll-margin-top')); view = { wide: node.clientWidth, high: node.clientHeight, free }; draw(); }, node);
  export const go = (by: number) => { at = Math.min(steps.length - 1, Math.max(0, at + by)); };
  const press = (event: MouseEvent) => { const box = (event.currentTarget as HTMLElement).getBoundingClientRect(); go(event.detail && event.clientX < box.left + box.width / 2 ? -1 : 1); };
  const key = (event: KeyboardEvent) => { const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key]; if (by) { event.preventDefault(); event.stopPropagation(); go(by); } };
  /** Where a page lies on the table, and how large it is. */
  const lies = (i: number): Attachment<HTMLElement> => (node) => { const { wide, high } = pages[i]!; Object.assign(node.style, { left: `${steps.find(({ page }) => page === i)?.left ?? 0}px`, width: `${wide}px`, height: `${high}px` }); };
</script>

<div class="panels" {@attach size}>
  <!-- Only the page it is at and the ones beside it are there. -->
  <div class="table" bind:this={table}>{#each pages as one, i (i)}{#if Math.abs(i - page) < 2}<img src={one.art} alt="" draggable="false" {@attach lies(i)} />{/if}{/each}</div>
  <span class="dark" bind:this={dark} {@attach share('--much', () => !whole, 'refocus')}></span>
  <button class="hit" type="button" aria-label={`${label}, page ${page + 1}`} onclick={press} onkeydown={key} {@attach answer.watch}></button>
</div>

<style>
  /* What stands over it at the top and the foot keeps that free, and a script reads it from here. */
  .panels { scroll-margin-top: var(--reach-blur); position: relative; width: 100%; height: 100%; overflow: hidden; }
  .table { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
  img { position: absolute; top: 0; display: block; max-width: none; }
  .dark { --much: 1; position: absolute; inset: 0; background: color-mix(in srgb, var(--canvas) calc((0.7 + var(--much) * 0.22) * 100%), transparent); pointer-events: none; } /* by hand: the shape of the page is only just there */
  .hit { position: absolute; inset: 0; padding: 0; border: 0; background: none; cursor: pointer; pointer-events: auto; }
</style>
