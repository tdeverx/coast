<!--
  One picture of something, on the glass every panel has, with one sentence about it. No heading, no legend and no buttons: whatever is pointed at changes the sentence.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Surface from '../elements/Surface.svelte';
  import Text from '../elements/Text.svelte';
  import { nearScreen } from '../materials/near';
  import { markOf, marks } from './marks';
  let { name, says, note, round = false, bare = false, large = false, live = false, at, from = 0, to, onat, onpress, children }: {
    /** What it is, for a screen reader. */
    name: string;
    /** The start of the sentence: a number, a day, a place. */
    says?: string;
    /** The rest of it. */
    note?: string;
    /** It is a circle, so the sentence stands beside it, at the foot. */
    round?: boolean;
    /** It has a shape of its own, like a record, so there is no glass round it. */
    bare?: boolean;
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

<div class="widget" class:whole={large && live} {@attach watch}>{#if near}<Surface material={bare ? 'none' : 'glass'} size="panel" nest label={press && `${name}. ${[says, note].filter(Boolean).join(', ')}`} onclick={press}>
  <span class="box" class:round data-body>
    <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events (it is a slider when it can be used) -->
    <span class="field" class:live {...walk} onkeydown={walks ? keys : undefined} onclick={live && onpress ? (event) => { const mark = markOf(event); if (mark !== undefined) onpress(mark); } : undefined} {@attach marks((now) => onat?.(now), () => live)}>{@render children()}</span>
    {#if says || note}<span class="words">{#if says}<Text role={large ? 'long' : 'title'} lines={1}>{says}</Text>{/if}{#if note}<Text role={large ? 'body' : 'small'} quiet lines={1}>{note}</Text>{/if}</span>{/if}
  </span>
</Surface>{/if}</div>

<style>
  /* As high as the wall says, or on its own as high as a panel is wide. */
  .widget { --tall: var(--outer-height, var(--size-panel)); height: var(--tall); }
  /* The one thing a page is about gets the room of two cards, one on the other. */
  .whole { --tall: calc(2 * var(--size-card) + var(--space-gap)); }
  .box { --here: calc(var(--tall) - 2 * var(--space-nest)); position: relative; display: flex; flex-direction: column-reverse; gap: var(--space-gap); width: 100%; height: var(--here); container-type: size; }
  .field { position: relative; display: block; flex: 1; width: 100%; min-height: 0; container-type: size; border-radius: inherit; }
  .live { touch-action: pan-y; cursor: pointer; }
  .words { display: grid; grid-template-columns: minmax(0, 1fr); padding: var(--space-nest) var(--outer-ink, 0px) 0; pointer-events: none; }
  /* As big as leaves room for the sentence under it, or beside it once there is more room there. */
  .round { display: block; }
  .round > .field { --across: min(100cqw, 100cqh - var(--size-control) - var(--space-gap)); position: absolute; top: 0; right: calc((100cqw - var(--across)) / 2); width: var(--across); height: var(--across); border-radius: var(--radius-round); }
  .round > .words { position: absolute; inset: auto 0 0; padding-block: 0 var(--space-nest); }
  @container (min-aspect-ratio: 5 / 4) {
    .round > .field { --across: min(100cqh, 100cqw * 0.62); top: calc((100cqh - var(--across)) / 2); right: 0; }
    .round > .words { right: calc(min(100cqh, 100cqw * 0.62) - var(--space-gap)); }
  }
</style>
