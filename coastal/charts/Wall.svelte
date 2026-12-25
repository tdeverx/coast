<!--
  Widgets of any width, set so that every line is full whatever is on it and in whatever order. Hold one and move it, and the others make room.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Text from '../elements/Text.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { resized } from '../materials/resized';
  import { fits, type WallItem } from './wall';
  let { items = $bindable(), label, title, roomy = false, still = false, editing = false, children }: {
    /** In their order. Moving one hands over a new list. */
    items: WallItem[];
    /** For a screen reader. */
    label: string;
    /** A few words over it, like the name of a row, when there is more than one wall. */
    title?: string;
    /** Higher ones, for a page that is about them. */
    roomy?: boolean;
    /** They stay where they are. */
    still?: boolean;
    /** Someone is setting it up: one is picked up at once, and not only after it has been held. */
    editing?: boolean;
    /** Draws one: a `Widget`. */
    children: Snippet<[item: WallItem]>;
  } = $props();
  // by hand: in ms and px: held this long it is picked up, sooner than a menu comes. A finger that went this far meant to scroll. And as long as the others take to make room
  const { follow, arrive } = useMotion(), HELD = 320, TREMBLES = 8, SETTLES = 260;
  let wide = $state(0), gap = $state(0), element: HTMLElement;
  const laid = $derived(fits(items, wide, gap));
  const measure: Attachment<HTMLElement> = (node) => resized(() => { wide = node.clientWidth; gap = parseFloat(getComputedStyle(node).columnGap) || 0; }, node);

  let held = $state<string>(), start = { x: 0, y: 0 }, wait: ReturnType<typeof setTimeout> | undefined, moved = 0, quiet = false;
  const down = (event: PointerEvent, id: string) => {
    if (still || event.button || !event.isPrimary) return;
    start = { x: event.clientX, y: event.clientY };
    clearTimeout(wait);
    wait = setTimeout(() => { held = id; }, editing && event.pointerType === 'mouse' ? 0 : HELD);
  };
  /** It trades places with whatever it is over. */
  const move = (event: PointerEvent) => {
    if (!held) { if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > TREMBLES) clearTimeout(wait); return; }
    if (performance.now() - moved < SETTLES) return;
    const to = document.elementsFromPoint(event.clientX, event.clientY).map((one) => one.closest<HTMLElement>('[data-tile]')).find((one) => one && element.contains(one))?.dataset.tile;
    if (!to || to === held) return;
    const next = items.filter(({ id }) => id !== held), at = items.findIndex(({ id }) => id === to);
    next.splice(at, 0, items.find(({ id }) => id === held)!);
    items = next;
    moved = performance.now();
    quiet = true;
  };
  const up = () => { clearTimeout(wait); if (!held) return; held = undefined; setTimeout(() => { quiet = false; }); };
  // What was moved was not pressed.
  const click = (event: MouseEvent) => { if (quiet) { event.stopPropagation(); event.preventDefault(); } quiet = false; };
  /** While one is held the finger does not scroll. */
  const keeps: Attachment<HTMLElement> = (node) => { const stop = new AbortController(); node.addEventListener('touchmove', (event) => { if (held) event.preventDefault(); }, { signal: stop.signal, passive: false }); return () => stop.abort(); };
  $effect(() => () => clearTimeout(wait));
</script>

<svelte:window onpointermove={move} onpointerup={up} onpointercancel={up} />
{#if title}<div class="title" data-ends="all"><Text as="h3">{title}</Text></div>{/if}
<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events (what is in it is there for the keyboard) -->
<div class="wall" class:roomy class:editing class:held={!!held} role="group" aria-label={label} bind:this={element} style:--lines={laid.lines} onclickcapture={click} {@attach measure} {@attach keeps}>
  {#if wide}{#each items as item (item.id)}{@const place = laid.places.get(item.id)!}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="tile" class:up={held === item.id} data-tile={item.id} style:--of={place.lines} onpointerdown={(event) => down(event, item.id)}
      {@attach follow('--x', () => laid.places.get(item.id)?.x, 'push')} {@attach follow('--line', () => laid.places.get(item.id)?.line, 'push', '')} {@attach follow('--wide', () => laid.places.get(item.id)?.wide, 'push')}><div {@attach arrive()}>{@render children(item)}</div></div>
  {/each}{/if}
</div>

<style>
  /* As far in as the sentence of a widget, and as far from the first one as a row is from its name. */
  .title { --outer-ink: var(--space-gap); margin-block-end: var(--space-nest); }
  /* Two low ones and the gap between them are as high as a panel is wide. */
  .wall { --low: calc((var(--size-panel) - var(--space-gap)) / 2); --lines: 0; position: relative; column-gap: var(--space-gap); height: calc(var(--lines) * (var(--low) + var(--space-gap)) - var(--space-gap)); }
  .roomy { --low: var(--size-card); }
  .tile { --x: 0px; --line: 0; --wide: 0px; --of: 1; --outer-height: calc(var(--of) * (var(--low) + var(--space-gap)) - var(--space-gap)); position: absolute; left: 0; top: 0; width: var(--wide); height: var(--outer-height); translate: var(--x) calc(var(--line) * (var(--low) + var(--space-gap))); -webkit-touch-callout: none; user-select: none; -webkit-user-select: none; }
  .editing .tile { cursor: grab; }
  .held { cursor: grabbing; }
  .up { --corner: var(--radius); outline: var(--size-line) solid var(--ink); border-radius: var(--corner); }
</style>
