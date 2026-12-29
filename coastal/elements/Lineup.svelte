<!--
  What is on, one after another, each as high as it is long, made of its picture.
  Dragged up or down one goes before or after another, on a touchscreen after holding it: the others make room, and the order changes once it is let go. With the keyboard the arrows move it.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { useAnswer } from '../materials/answer.svelte';
  import Swap from '../materials/Swap.svelte';
  import Shade from '../materials/Shade.svelte';
  import Button from './Button.svelte';
  import { useOrder } from './order.svelte';
  import Text from './Text.svelte';
  let { all, between, onmove, onout, onopen }: {
    /** From first to last. `head` is its largest word, like when it starts, and `minutes` how long it takes. */
    all: { id: string; name: string; head: string; minutes: number; art?: string }[];
    /** What is between two of them, like a break. With a `menu` it is a small button that changes it, for all of them. */
    between?: { label: string; menu?: Snippet };
    /** Hears which one goes how many places on, so they can be put in order. */
    onmove?: (id: string, by: number) => void;
    /** Hears which one is taken out. */
    onout?: (id: string) => void;
    /** Hears which one is pressed, for ones that stay as they are. */
    onopen?: (id: string) => void;
  } = $props();
  const order = useOrder((id, by) => onmove?.(id, by)), held = $derived(order.held);
  const answers = new Map<string, ReturnType<typeof useAnswer>>();
  const answerOf = (id: string) => { let one = answers.get(id); if (!one) answers.set(id, (one = useAnswer(() => !!onopen, () => false))); return one; };
  /** How high it is, by how long it takes. */
  const high = (minutes: number): Attachment<HTMLElement> => (node) => { node.style.setProperty('--long', String(minutes)); };
</script>

{#snippet piece({ name, head, minutes, art }: (typeof all)[number], id?: string)}
  <span class="piece" data-corner {@attach high(minutes)}>
    {#if art}<img data-cover="out" src={art} alt="" draggable="false" />{/if}<span class="shade"><Shade /></span>{#if onopen && !onmove}<span class="shade" data-tint></span>{/if}
    <span class="words"><span class="head"><Text role="long" counts>{head}</Text>{#if id && onout}<span data-still><Button bare size="small" material="clear" icon="close" label={`Take out ${name}`} onclick={() => onout(id)} /></span>{/if}</span><Text lines={1}>{name}</Text></span>
  </span>
{/snippet}

<div class="all" role="list">{#each all as one, i (one.id)}
  {@const { id } = one}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (the arrow keys move it) -->
  <div class="one" data-id={id} class:held={held === id} class:moves={onmove} role="listitem" aria-label={`${one.name}, ${i + 1} of ${all.length}`} aria-keyshortcuts={onmove && 'ArrowUp ArrowDown'} tabindex={onmove && 0} onkeydown={onmove && order.keys(id)}>
    <div {@attach onmove && order.item(id)}>{#if onopen && !onmove}{@const answer = answerOf(id)}<button type="button" data-answer={answer.steps} {@attach answer.watch} aria-label={one.name} onclick={() => onopen(id)}>{@render piece(one)}</button>{:else}{@render piece(one, id)}{/if}</div>
    {#if i < all.length - 1}<span class="between"><Swap fit id={held === undefined && between ? 'between' : undefined} what={held === undefined ? between : undefined}>{#snippet children({ label, menu })}{#if menu}<Button size="small" material="clear" {label} {menu} />{:else}<Text role="small" quiet counts>{label}</Text>{/if}{/snippet}</Swap></span>{/if}
  </div>
{/each}</div>

<style>
  /* by hand: an hour is as high as a button and what is round it */
  .all { --minute: calc((var(--size-control) + var(--space-nest)) / 60); position: relative; display: grid; grid-template-columns: minmax(0, 1fr); }
  .moves { cursor: grab; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
  .held { z-index: 1; cursor: grabbing; }
  .between { display: grid; place-items: center; height: calc(var(--size-control-small) + 2 * var(--space-tight)); }
  button { display: block; width: 100%; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: start; cursor: pointer; }
  /* by hand: never so low that its words don't fit, with room above, between and below them */
  .piece { --long: 0; --corner: var(--radius); --side: max(calc(var(--long) * var(--minute)), calc(var(--size-control) + 3 * var(--space-gap))); position: relative; display: block; height: var(--side); overflow: hidden; background: var(--fill-quiet); }
  .shade { position: absolute; inset: 0; }
  .words { position: absolute; inset: var(--space-gap); display: flex; flex-direction: column; justify-content: space-between; }
  .head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-nest); }
</style>
