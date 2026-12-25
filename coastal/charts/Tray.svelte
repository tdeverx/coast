<!-- Covers that wait for a day. Drag one onto any day in sight, or press it and then the day. -->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { useAnswer } from '../materials/answer.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import type { ChartThing } from './data';
  let { things, picked = $bindable(), over = $bindable(), label, ondrop }: {
    things: ChartThing[];
    /** The one in someone's hand. */
    picked?: string;
    /** The day it is held over, for the chart that shows that day. */
    over?: number;
    /** For a screen reader. */
    label: string;
    /** It was let go over a day. */
    ondrop: (id: string, day: number) => void;
  } = $props();
  // by hand: under 6 px a cover was pressed, not picked up
  const { arrive } = useMotion(), STEADY = 6;
  let flying = $state<{ id: string; art: string; x: number; y: number; wide: number; live: boolean }>(), grab = { x: 0, y: 0 }, from = { x: 0, y: 0 }, moved = false;
  const down = (event: PointerEvent, { id, art }: ChartThing) => {
    if (event.button || !event.isPrimary) return;
    const node = event.currentTarget as HTMLElement, box = node.getBoundingClientRect();
    from = { x: event.clientX, y: event.clientY }; grab = { x: event.clientX - box.left, y: event.clientY - box.top }; moved = false;
    flying = { id, art, x: box.left, y: box.top, wide: box.width, live: false };
    node.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent) => {
    if (!flying || (!flying.live && Math.hypot(event.clientX - from.x, event.clientY - from.y) < STEADY)) return;
    moved = true;
    flying = { ...flying, live: true, x: event.clientX - grab.x, y: event.clientY - grab.y };
    picked = flying.id;
    const day = document.elementsFromPoint(event.clientX, event.clientY).map((one) => one.closest<HTMLElement>('[data-drop]')).find(Boolean);
    over = day ? Number(day.dataset.drop) : undefined;
  };
  const up = (event: PointerEvent) => {
    const one = flying, day = over;
    flying = undefined; over = undefined;
    if (!one?.live) return;
    picked = undefined;
    if (event.type === 'pointerup' && day !== undefined) ondrop(one.id, day);
  };
  /** Over everything, whatever it was picked up from and is held over. */
  const flies: Attachment<HTMLElement> = (node) => { node.showPopover(); };
  const answer = useAnswer(() => true, () => false);
</script>

<svelte:window onkeydown={(event) => { if (event.key === 'Escape' && picked) { event.stopImmediatePropagation(); picked = undefined; } }} />
<div class="tray" role="group" aria-label={label}>{#each things as thing (thing.id)}
  <button type="button" class="one" class:picked={picked === thing.id} class:back={picked !== undefined && picked !== thing.id} data-corner aria-pressed={picked === thing.id} aria-label={`${thing.name}. Press, then press a day`} onpointerdown={(event) => down(event, thing)} onpointermove={move} onpointerup={up} onpointercancel={up} onclick={() => { if (!moved) picked = picked === thing.id ? undefined : thing.id; moved = false; }} {@attach answer.watch} {@attach arrive()}><img src={thing.art} alt="" draggable="false" /></button>
{/each}</div>
{#if flying?.live}<div class="flying" popover="manual" data-corner data-lg-ignore style:--x={`${flying.x}px`} style:--y={`${flying.y}px`} style:--across={`${flying.wide}px`} {@attach flies}><img src={flying.art} alt="" /></div>{/if}

<style>
  /* by hand: a cover is two controls wide, big enough to hold */
  .tray { display: grid; grid-template-columns: repeat(auto-fill, calc(var(--size-control) * 2)); justify-content: space-between; gap: var(--space-gap); pointer-events: auto; }
  /* by hand: the same two controls */
  .one, .flying { --corner: var(--radius); --side: calc(var(--size-control) * 2); position: relative; margin: 0; padding: 0; border: 0; background: var(--fill-quiet); aspect-ratio: var(--shape-poster); overflow: clip; }
  .one { cursor: grab; touch-action: none; }
  img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
  .one::after { content: ''; position: absolute; inset: 0; background: transparent; transition: background var(--motion); }
  .back::after { background: var(--fill-shade); }
  .picked { outline: var(--size-line) solid var(--ink); }
  .flying { --x: 0px; --y: 0px; --across: 0px; position: fixed; inset: 0 auto auto 0; width: var(--across); translate: var(--x) var(--y); pointer-events: none; }
</style>
