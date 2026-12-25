<!--
  One picture of something with one sentence about it, and the sentence always stands in the same place: top left, as far in as text stands in any glass. No heading, no legend and no buttons: whatever is pointed at changes the sentence.
  It stands on the glass every panel has, unless it has a shape of its own.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Surface from '../elements/Surface.svelte';
  import Text from '../elements/Text.svelte';
  import { nearScreen } from '../materials/near';
  import { markOf, marks } from './marks';
  let { name, says, note, round = false, bare = false, over = false, large = false, live = false, at, from = 0, to, onat, onpress, children }: {
    /** What it is, for a screen reader. */
    name: string;
    /** The start of the sentence: a number, a day, a place. */
    says?: string;
    /** The rest of it. */
    note?: string;
    /** It is a circle: as big as fits under the sentence, or beside it where the widget is wide. */
    round?: boolean;
    /** It has a shape of its own, like a record, so there is no glass round it and all of the room is its own. The sentence stands where it does on glass. */
    bare?: boolean;
    /** It is a picture as big as the widget, and its own ground: no glass, and the sentence stands on it. The picture darkens itself there. */
    over?: boolean;
    /** For a page that is about it: the sentence is bigger. */
    large?: boolean;
    /** Not one of many to press, but the thing itself: a finger can draw along it, the arrow keys walk over it, and a press is one on a mark. */
    live?: boolean;
    /** The mark that is chosen now, as its `data-i` says. */
    at?: number;
    /** The first and the last mark, for the arrow keys. */
    from?: number;
    to?: number;
    /** Hears which mark is pointed at, or that none is. */
    onat?: (at: number | undefined) => void;
    /** Hears a press, and on which mark that was. */
    onpress?: (at: number | undefined) => void;
    /** The chart. It fills the room it is given. */
    children: Snippet;
  } = $props();
  let near = $state(false);
  const watch: Attachment<HTMLElement> = (node) => nearScreen(node, (is) => { near = is; });
  const walks = $derived(live && to !== undefined && !!onat);
  function keys(event: KeyboardEvent) {
    if (!walks || to === undefined) return;
    const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
    if (event.key === 'Escape' && at !== undefined) onat?.(undefined);
    else if (event.key === 'Home') onat?.(from);
    else if (event.key === 'End') onat?.(to);
    else if (event.key === 'Enter' && at !== undefined) onpress?.(at);
    else if (step) onat?.(at === undefined ? to : Math.min(to, Math.max(from, at + step)));
    else return;
    event.preventDefault();
    event.stopPropagation();
  }
  const walk = $derived(walks ? { role: 'slider' as const, tabindex: 0, 'aria-label': name, 'aria-valuemin': from, 'aria-valuemax': to, 'aria-valuenow': at ?? to, 'aria-valuetext': [says, note].filter(Boolean).join(', ') } : {});
  const press = $derived(!onpress || live ? undefined : (event: MouseEvent) => onpress(markOf(event)));
</script>

<div class="widget" class:whole={large && live} {@attach watch}>{#if near}<Surface material={bare || over ? 'none' : 'glass'} size="panel" nest label={press && `${name}. ${[says, note].filter(Boolean).join(', ')}`} onclick={press}>
  <span class="box" class:own={bare || over} data-body><span class="lay" class:round class:over>
    <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events (it is a slider when it can be used) -->
    <span class="field" class:live {...walk} onkeydown={walks ? keys : undefined} onclick={live && onpress ? (event) => { const mark = markOf(event); if (mark !== undefined) onpress(mark); } : undefined} {@attach marks((now) => onat?.(now), () => live)}><span class="room">{@render children()}</span></span>
    {#if says || note}<span class="words">{#if says}<Text role={large ? 'long' : 'title'} lines={1}>{says}</Text>{/if}{#if note}<Text role={large ? 'body' : 'small'} quiet lines={1}>{note}</Text>{/if}</span>{/if}
  </span></span>
</Surface>{/if}</div>

<style>
  /* As high as the wall says, or on its own as high as a panel is wide. */
  .widget { --tall: var(--outer-height, var(--size-panel)); height: var(--tall); }
  /* The one thing a page is about gets the room of two cards, one on the other. */
  .whole { --tall: calc(2 * var(--size-card) + var(--space-gap)); }
  .box { --here: calc(var(--tall) - 2 * var(--space-nest)); --in: var(--outer-ink, 0px); --top: var(--space-nest); display: block; width: 100%; height: var(--here); container-type: size; }
  /* Without glass there is nothing to stand in from, so it is as big as the glass would be, and as round. The words keep their place. */
  .own { --here: var(--tall); --in: calc(var(--outer-ink, 0px) + var(--space-nest)); --top: var(--space-gap); --outer-corner: var(--radius); width: calc(100% + 2 * var(--space-nest)); margin: calc(-1 * var(--space-nest)); }
  /* The sentence on top, the picture in all the room under it. */
  .lay { position: relative; display: grid; grid-template: auto minmax(0, 1fr) / minmax(0, 1fr); gap: var(--space-nest); height: 100%; }
  .words { grid-area: 1 / 1; position: relative; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; padding: var(--top) var(--in) 0; pointer-events: none; }
  .field { grid-area: 2 / 1; position: relative; display: block; min-width: 0; min-height: 0; container-type: size; --corner: var(--outer-corner); border-radius: var(--corner); }
  .lay:not(:has(.words)) > .field { grid-row: 1 / -1; }
  .live { touch-action: pan-y; cursor: pointer; }
  .room { position: absolute; inset: 0; display: block; container-type: size; border-radius: inherit; }
  /* A circle is as big as the room lets it be, and stands in the middle of it. */
  .round .room { inset: calc((100cqh - min(100cqw, 100cqh)) / 2) calc((100cqw - min(100cqw, 100cqh)) / 2); border-radius: var(--radius-round); }
  /* Where the widget is wide the circle has all of its height, at the end, and the sentence stays where it is. */
  @container (min-aspect-ratio: 5 / 4) {
    /* by hand: the circle takes at most this much of a wide one, so the sentence keeps its room */
    .round { grid-template: minmax(0, 1fr) / minmax(0, 1fr) min(100cqh, 100cqw * 0.62); }
    .round > .words { grid-area: 1 / 1; }
    .round > .field { grid-area: 1 / 2; }
  }
  /* A picture has it all, and the words lie on it. */
  .over > .field { grid-area: 1 / 1 / -1 / -1; }
</style>
