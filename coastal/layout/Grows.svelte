<!--
  A card that comes out of its row and grows into a large one, right where it stands, while those beside it make way. It is still in the page, so it scrolls along with it, and it goes back into the row it came from.
  What stands in it is a large `Card`. This only takes it from the one size to the other.
-->
<script lang="ts">
  import { onMount, untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { useMotion } from '../materials/linked.svelte';
  import Plane from '../materials/Plane.svelte';
  import { moves } from '../tokens/hands';
  import { holds } from './holds';
  let { from, open, art, through, element = $bindable(), ongone, children }: {
    /** The picture it comes out of. */
    from: HTMLElement;
    /** While it goes back it is still drawn, until `ongone`. */
    open: boolean;
    /** What that picture shows. It turns into the large one on the way. */
    art?: string;
    /** What was under the pointer when it grew, like a play button. Someone was about to press that, so a press before the pointer has moved still does. */
    through?: HTMLElement;
    /** All of it on the page, to know whether a pointer is on it. */
    element?: HTMLElement;
    ongone?: () => void;
    /** Draws the large card. Hears whether it is large enough for what is on it. */
    children: Snippet<[there: boolean]>;
  } = $props();
  const { share } = useMotion();
  let body = $state<HTMLElement>(), inner = $state<HTMLElement>(), small = $state<HTMLElement>(), room = $state<HTMLElement>();
  let set = $state(false), there = $state(false), still = $state(false);
  type Box = { left: number; top: number; width: number; height: number };
  let start: Box, end: Box, beside: { node: HTMLElement; by: number }[] = [];
  onMount(() => {
    const at = from.getBoundingClientRect(), page = body!.offsetParent!.getBoundingClientRect(), free = room!.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = inner!;
    const within = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high));
    const left = within(at.left + (at.width - width) / 2, free.left, free.right - width), top = within(at.top + (at.height - height) / 2, free.top, free.bottom - height);
    start = { left: at.left - page.left, top: at.top - page.top, width: at.width, height: at.height };
    end = { left: left - page.left, top: top - page.top, width, height };
    // Only its own line, where cards stand in several.
    const row = from.closest('[role="group"], [data-cards]'), line = ([...(row?.children ?? [])] as HTMLElement[]).filter((node) => { const { top, bottom } = node.getBoundingClientRect(); return node.contains(from) || (top < at.bottom && bottom > at.top); }), mine = line.findIndex((node) => node.contains(from));
    // Its place in the line, not the picture: that one is a little larger while the pointer is on it.
    const slot = line[mine]?.getBoundingClientRect() ?? at;
    beside = line.flatMap((node, i) => (i === mine ? [] : [{ node, by: i < mine ? left - slot.left : left + width - slot.right }]));
    // A row rests at its cards. When they make way, Firefox would scroll it to where they went, and this one stays.
    const rests = row instanceof HTMLElement ? holds(row, 'scroll-snap-type', 'none') : undefined;
    place(0);
    queueMicrotask(() => { set = true; });
    return () => { for (const { node } of beside) node.style.translate = ''; rests?.(); };
  });
  function place(out: number) {
    if (!body || !inner || !end) return;
    const between = (side: keyof Box) => start[side] + (end[side] - start[side]) * out, width = between('width'), height = between('height');
    for (const side of ['left', 'top', 'width', 'height'] as const) body.style[side] = `${between(side).toFixed(2)}px`;
    // The large one is there from the start, small enough to fill this and no smaller, so its picture never jumps.
    inner.style.scale = Math.max(width / end.width, height / end.height).toFixed(4);
    // by hand: the small picture is gone after half of the way
    if (small) small.style.opacity = Math.max(0, 1 - 2 * out).toFixed(4);
    for (const { node, by } of beside) node.style.translate = `${(by * out).toFixed(2)}px`;
    // by hand: words come once most of it is there, and it is not cut off any more once it is as good as still
    there = set && open && out > 0.7; still = open && Math.abs(1 - out) < 0.002;
  }
  const grows = share('--out', () => set && open, 'push', { hear: (out) => untrack(() => place(out)), gone: () => { if (set && !open) ongone?.(); } });
  const press: Attachment<HTMLElement> = (node) => {
    const stop = new AbortController(), { signal } = stop;
    let first: { x: number; y: number } | undefined, meant = untrack(() => through);
    node.addEventListener('pointermove', ({ clientX: x, clientY: y }) => { first ??= { x, y }; if (Math.hypot(x - first.x, y - first.y) > moves.drags) meant = undefined; }, { signal });
    node.addEventListener('click', (event) => { if (!meant?.isConnected || !event.detail) return; event.preventDefault(); event.stopPropagation(); const what = meant; meant = undefined; what.click(); }, { signal, capture: true });
    return () => stop.abort();
  };
</script>

<div class="room" bind:this={room}></div>
<div class="grows" inert={!open} bind:this={element}>
  <div class="body" class:still data-corner bind:this={body} {@attach grows} {@attach press}>
    <Plane>
      <div class="inner" bind:this={inner}>{@render children(there)}</div>
      {#if art}<img class="small" src={art} alt="" draggable="false" bind:this={small} />{/if}
    </Plane>
  </div>
</div>

<style>
  /* As far as it may go: under the strip along the top, and an edge from the other sides. */
  .room { position: fixed; inset: var(--reach-blur) var(--space-edge) var(--space-edge); visibility: hidden; pointer-events: none; }
  .grows { position: absolute; inset: 0; pointer-events: none; }
  .body { --out: 0; --corner: var(--radius); --side: var(--size-card); position: absolute; background: var(--canvas); overflow: clip; pointer-events: auto; }
  .still { overflow: visible; }
  .inner { position: absolute; left: calc(100% / 2); top: calc(100% / 2); translate: calc(-100% / 2) calc(-100% / 2); }
  .small { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; pointer-events: none; }
</style>
