<!--
  Several stories side by side through the same time, each on a line of its own, with the main one large in the middle. Where one runs into another its line goes over to it.
  It goes sideways, from the first to the last, and opens at the one you are at. The rows are as high as the screen has room for.
-->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Text from '../elements/Text.svelte';
  import { useLink } from '../materials/linked.svelte';
  import { resized } from '../materials/resized';
  import { together } from '../materials/together';
  import { lay } from './lay';
  import { spotsOf, type Lane, type Meeting } from './lanes';
  let { label, lanes, order, meetings = [], at, picked, children }: {
    /** For a screen reader. */
    label: string;
    /** The main one first. */
    lanes: Lane[];
    /** The ids of everything in all of them, in the order of time. */
    order: string[];
    meetings?: Meeting[];
    /** The id of the one you are at. It opens with that in the middle. */
    at?: string;
    /** The id of a lane to look at. The lines of the others step back. */
    picked?: string;
    /** Draws one, a poster `Card`. Its row says how large. */
    children: Snippet<[id: string, main: boolean]>;
  } = $props();
  const link = useLink();
  let view = $state<HTMLElement>(), high = $state(0), token = $state.raw({ gap: 0, nest: 0, line: 0 });
  const measure: Attachment<HTMLElement> = (node) => resized(() => {
    const style = getComputedStyle(node), of = (name: string) => parseFloat(style.getPropertyValue(name));
    high = node.clientHeight; token = { gap: of('--space-gap'), nest: of('--space-nest'), line: 2 * of('--space-gap') };
  }, node);
  const depth = $derived([...spotsOf(lanes, order, { main: 0, side: 0, gap: 0, step: 0, shape: 0 }).rows.values()]);
  const above = $derived(-Math.min(0, ...depth)), below = $derived(Math.max(0, ...depth));
  // The main one is twice as high as the others. Over each of the others is room for its name.
  const side = $derived(Math.max(0, (high - (above + below) * token.line - token.gap) / (above + below + 2))), main = $derived(2 * side);
  // by hand: the shape of a poster, and a step of a quarter of one from each to the next in time
  const all = $derived(spotsOf(lanes, order, { main, side, gap: token.nest, step: side / 4, shape: 2 / 3 }));
  const top = (row: number) => (row < 0 ? (row + above) * (side + token.line) + token.line : row ? above * (side + token.line) + token.gap + main + (row - 1) * (side + token.line) + token.line : above * (side + token.line) + token.gap);
  const middle = (row: number) => top(row) + (row ? side : main) / 2;
  const laneOf = $derived(new Map(lanes.flatMap((lane) => lane.items.map((id) => [id, lane] as const))));
  /** Out of the side of one, along its row, and over to the edge of the other: two sides of a box, with a round corner between them. */
  const bend = ({ from, to, colour }: Meeting) => {
    const a = all.spots.get(from)!, b = all.spots.get(to)!, x = a.x + a.wide / 2, y = middle(a.row), over = b.x + b.wide / 2, down = b.row > a.row, end = down ? top(b.row) : top(b.row) + (b.row ? side : main);
    return { '--x': Math.min(x, over), '--y': Math.min(y, end), '--wide': Math.abs(over - x), '--high': Math.abs(end - y), '--colour': colour };
  };
  const along = ({ colour, items }: Lane) => { const from = all.spots.get(items[0]!)!, to = all.spots.get(items.at(-1)!)!; return { '--x': from.x, '--y': middle(from.row), '--wide': to.x - from.x, '--colour': colour }; };
  const named = ({ items }: Lane) => { const from = all.spots.get(items[0]!)!, to = all.spots.get(items.at(-1)!)!; return { '--x': from.x, '--y': top(from.row) - token.line + token.nest, '--wide': to.x + to.wide - from.x }; };
  const back = (lane?: string) => (picked && picked !== lane ? '' : undefined);
  const start: Attachment<HTMLElement> = (node) => {
    const id = at, ready = high > 0;
    if (!id || !ready) return;
    return untrack(() => { const spot = all.spots.get(id); return spot && together(node, () => { node.scrollLeft = spot.x + spot.wide / 2 - node.clientWidth / 2; }); });
  };
  /** A wheel that only goes up and down goes along the lanes, since nothing here goes up and down. */
  const wheel: Attachment<HTMLElement> = (node) => {
    const turn = (event: WheelEvent) => { if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return; event.preventDefault(); node.scrollLeft += event.deltaY; link.moved([node]); };
    node.addEventListener('wheel', turn, { passive: false });
    return () => node.removeEventListener('wheel', turn);
  };
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex (it scrolls, so the keyboard has to reach it) -->
<div class="lanes" role="group" aria-label={label} tabindex="0" bind:this={view} {@attach measure} {@attach start} {@attach wheel}>
  {#if side}<div class="all" {@attach lay({ '--wide': all.wide })}>
    {#each lanes as lane (lane.id)}<span class="along" data-back={back(lane.id)} {@attach lay(along(lane))}></span>{/each}
    {#each meetings as one (`${one.from} ${one.to}`)}<span class="bend" class:down={all.spots.get(one.to)!.row > all.spots.get(one.from)!.row} data-front={picked && picked === laneOf.get(one.from)?.id ? '' : undefined} data-back={back(laneOf.get(one.from)?.id)} {@attach lay(bend(one))}></span>{/each}
    {#each lanes as lane (lane.id)}{#if all.rows.get(lane.id)}<div class="name" {@attach lay(named(lane))}><span><Text role="small">{lane.name}</Text></span></div>{/if}{/each}
    {#each order as id (id)}{@const spot = all.spots.get(id)!}<div class="one" {@attach lay({ '--x': spot.x, '--y': top(spot.row), '--outer-card': spot.row ? side : main })}>{@render children(id, !spot.row)}</div>{/each}
  </div>{/if}
</div>

<style>
  /* Between the two strips along the top and the foot of the screen. */
  .lanes { height: calc(100svh - 2 * var(--reach-blur)); padding-inline: var(--space-edge); overflow: auto hidden; overscroll-behavior-x: contain; scrollbar-width: none; }
  .all { --wide: 0px; --outer-corner: var(--space-nest); position: relative; width: var(--wide); height: 100%; }
  .all > * { --x: 0px; --y: 0px; --colour: var(--ink); --line: var(--colour); position: absolute; left: var(--x); top: var(--y); }
  .along { width: var(--wide); height: var(--size-line); background: var(--line); transition: background var(--motion); }
  .bend { --high: 0px; box-sizing: border-box; width: var(--wide); height: var(--high); border: 0 solid var(--line); border-width: 0 var(--size-line) var(--size-line) 0; border-end-end-radius: var(--size-control); pointer-events: none; }
  .bend.down { border-width: var(--size-line) var(--size-line) 0 0; border-start-end-radius: var(--size-control); border-end-end-radius: 0; }
  /* Where it goes over, it may pass lanes that share its row, so it steps back until its lane is the one looked at. */
  .all > .bend:not([data-front], [data-back]) { --line: color-mix(in srgb, var(--colour) var(--opacity-off), transparent); }
  .all > [data-back] { --line: color-mix(in srgb, var(--colour) var(--opacity-quiet), transparent); }
  /* The name of a lane stays in sight for as long as any of it is. */
  .name { display: flex; width: var(--wide); pointer-events: none; }
  .name > span { position: sticky; left: 0; white-space: nowrap; }
</style>
