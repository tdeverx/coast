<!--
  What is on, one after another, each as high as it is long, made of its picture.
  Dragged up or down one goes before or after another, on a touchscreen after holding it: the others make room, and the order changes once it is let go. With the keyboard the arrows move it.
-->
<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { useAnswer } from '../materials/answer.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Swap from '../materials/Swap.svelte';
  import Shade from '../materials/Shade.svelte';
  import { moves, waits } from '../tokens/hands';
  import Button from './Button.svelte';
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
  const { shifts } = useMotion(), glides = shifts();
  /** The one in the hand. */
  let held = $state<string>(), list = $state<HTMLElement>();
  const answers = new Map<string, ReturnType<typeof useAnswer>>();
  const answerOf = (id: string) => { let one = answers.get(id); if (!one) answers.set(id, (one = useAnswer(() => !!onopen, () => false))); return one; };
  const pieces = () => [...(list?.children ?? [])] as HTMLElement[], lifted = () => pieces().map((node) => node.firstElementChild as HTMLElement);
  /** It goes so many places on, and all of them glide to where they are then. `before` is what held them somewhere else. */
  const move = async (id: string, by: number, before = () => {}) => {
    const stood = glides.stood(lifted());
    before();
    if (by) { onmove?.(id, by); await tick(); }
    glides.go(stood);
  };
  /** How high it is, by how long it takes. */
  const high = (minutes: number): Attachment<HTMLElement> => (node) => { node.style.setProperty('--long', String(minutes)); };
  const set = (node: HTMLElement, off: number) => node.style.setProperty('--off', `${off.toFixed(1)}px`);

  /**
   * While one is in the hand the list itself stays as it is: that one goes with the pointer, and the others only make room for where it would land.
   * Each place is worked out from how high they are, never from where they stand halfway, so nothing goes back and forth. Let go, the order changes once.
   */
  const drags = (id: string): Attachment<HTMLElement> => (node) => {
    const stop = new AbortController(), { signal } = stop;
    let from = { x: 0, y: 0 }, at = 0, wait: ReturnType<typeof setTimeout> | undefined, pointer: number | undefined, grab = 0;
    /** The others in order, with how high each is, and what is between two. */
    let mine = 0, to = 0, tops: number[] = [], highs: number[] = [], gap = 0, others: { node: HTMLElement; top: number; high: number }[] = [];
    /** Where this one would stand as the `i`th. */
    const topAt = (i: number) => others.slice(0, i).reduce((sum, one) => sum + one.high + gap, 0);
    const put = () => {
      const top = at - grab - list!.getBoundingClientRect().top, lifts = lifted();
      set(lifts[mine]!, top - tops[mine]!);
      const middle = top + highs[mine]! / 2, away = (i: number) => Math.abs(topAt(i) + highs[mine]! / 2 - middle);
      const next = others.reduce((best, _, i) => (away(i + 1) < away(best) ? i + 1 : best), 0);
      if (next === to) return;
      to = next;
      const stood = glides.stood(others.map((one) => one.node));
      let down = 0;
      others.forEach((one, i) => { if (i === to) down += highs[mine]! + gap; set(one.node, down - one.top); down += one.high + gap; });
      glides.go(stood);
    };
    const take = () => {
      const lifts = lifted();
      mine = to = pieces().indexOf(node); tops = pieces().map((one) => one.offsetTop); highs = lifts.map((one) => one.offsetHeight); gap = tops.length > 1 ? tops[1]! - highs[0]! : 0;
      others = lifts.map((one, i) => ({ node: one, top: tops[i]!, high: highs[i]! })).filter((_, i) => i !== mine);
      grab = from.y - lifts[mine]!.getBoundingClientRect().top; held = id; put();
    };
    const drop = () => { clearTimeout(wait); pointer = undefined; if (held !== id) return; held = undefined; const lifts = lifted(); void move(id, to - mine, () => { for (const one of lifts) one.style.removeProperty('--off'); }); };
    node.addEventListener('pointerdown', (event) => {
      if (event.button || pointer !== undefined || (event.target as Element).closest('button')) return;
      pointer = event.pointerId; from = { x: event.clientX, y: event.clientY }; at = event.clientY;
      if (event.pointerType === 'touch') wait = setTimeout(take, waits.holds);
    }, { signal });
    // On the window, so a fast hand never loses it.
    addEventListener('pointermove', (event: PointerEvent) => {
      if (event.pointerId !== pointer) return;
      at = event.clientY;
      if (held === id) return put();
      // A finger that goes on before it held the piece is scrolling.
      const touch = event.pointerType === 'touch';
      if (Math.hypot(event.clientX - from.x, event.clientY - from.y) > (touch ? moves.swipes : moves.drags)) (touch ? drop : take)();
    }, { signal });
    for (const end of ['pointerup', 'pointercancel'] as const) addEventListener(end, (event: PointerEvent) => { if (event.pointerId === pointer) drop(); }, { signal });
    // What scrolls under a hand that holds still moves the list, not the piece.
    addEventListener('scroll', () => { if (held === id) put(); }, { signal, capture: true, passive: true });
    node.addEventListener('touchmove', (event) => { if (held === id) event.preventDefault(); }, { signal, passive: false });
    return () => { stop.abort(); clearTimeout(wait); if (held === id) held = undefined; };
  };
  const keys = (id: string) => (event: KeyboardEvent) => { const by = { ArrowUp: -1, ArrowDown: 1 }[event.key], i = all.findIndex((one) => one.id === id); if (!by || event.target !== event.currentTarget) return; event.preventDefault(); if (all[i + by]) void move(id, by); };
</script>

{#snippet piece({ name, head, minutes, art }: (typeof all)[number], id?: string)}
  <span class="piece" data-corner {@attach high(minutes)}>
    {#if art}<img src={art} alt="" draggable="false" />{/if}<span class="shade"><Shade /></span>{#if onopen && !onmove}<span class="shade" data-tint></span>{/if}
    <span class="words"><span class="head"><Text role="long" counts>{head}</Text>{#if id && onout}<Button bare size="small" material="clear" icon="close" label={`Take out ${name}`} onclick={() => onout(id)} />{/if}</span><Text lines={1}>{name}</Text></span>
  </span>
{/snippet}

<div class="all" role="list" bind:this={list}>{#each all as one, i (one.id)}
  {@const { id } = one}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (the arrow keys move it) -->
  <div class="one" data-id={id} class:held={held === id} class:moves={onmove} role="listitem" aria-label={`${one.name}, ${i + 1} of ${all.length}`} aria-keyshortcuts={onmove && 'ArrowUp ArrowDown'} tabindex={onmove && 0} onkeydown={onmove && keys(id)} {@attach onmove && drags(id)}>
    <div class="lifts">{#if onopen && !onmove}{@const answer = answerOf(id)}<button type="button" data-answer={answer.steps} {@attach answer.watch} aria-label={one.name} onclick={() => onopen(id)}>{@render piece(one)}</button>{:else}{@render piece(one, id)}{/if}</div>
    {#if i < all.length - 1}<span class="between"><Swap fit id={held === undefined && between ? 'between' : undefined} what={held === undefined ? between : undefined}>{#snippet children({ label, menu })}{#if menu}<Button size="small" material="clear" {label} {menu} />{:else}<Text role="small" quiet counts>{label}</Text>{/if}{/snippet}</Swap></span>{/if}
  </div>
{/each}</div>

<style>
  /* by hand: an hour is as high as a button and what is round it */
  .all { --minute: calc((var(--size-control) + var(--space-nest)) / 60); position: relative; display: grid; grid-template-columns: minmax(0, 1fr); }
  .moves { cursor: grab; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
  .held { z-index: 1; cursor: grabbing; }
  .lifts { --off: 0px; transform: translateY(var(--off)); }
  .between { display: grid; place-items: center; height: calc(var(--size-control) - 2 * var(--space-nest) + 2 * var(--space-tight)); }
  button { display: block; width: 100%; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: start; cursor: pointer; }
  /* by hand: never so low that its words don't fit, with room above, between and below them */
  .piece { --long: 0; --corner: var(--radius); --side: max(calc(var(--long) * var(--minute)), calc(var(--size-control) + 3 * var(--space-gap))); position: relative; display: block; height: var(--side); overflow: hidden; background: var(--fill-quiet); }
  img, .shade { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .words { position: absolute; inset: var(--space-gap); display: flex; flex-direction: column; justify-content: space-between; }
  .head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-nest); }
</style>
