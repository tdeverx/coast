<!-- NEW. One thing at a time, top to bottom. Flick for the next. The pictures travel slower than the words, and can fill the
     space or stand in a frame of their own (`--feed-frame`, an inset). Knows nothing about what it shows. -->
<script lang="ts" generics="T extends { key: string; label: string }">
  import { untrack, type Snippet } from 'svelte';
  import { Spring } from './spring.svelte'; import { reduced, useMoves } from './feel';
  let { items, at = $bindable(0), depth = $bindable(0), label, framed = false, hint = false, picture, veil, words, onpress }: {
    items: T[]; at?: number; depth?: number; label: string; framed?: boolean; hint?: boolean;
    picture: Snippet<[T, number]>; veil?: Snippet; words?: Snippet<[T, number, number]>; onpress?: (item: T, e: MouseEvent) => void;
  } = $props();
  const moves = useMoves(), y = new Spring(untrack(() => at), moves.spring); let list: HTMLElement, driving = $state(false), touched = false, mine = untrack(() => at);
  const last = $derived(items.length - 1), hold = (free: boolean) => { if (list) list.style.scrollSnapType = free ? 'none' : ''; };
  function drive(to: number) { y.set(depth, { instant: true }); driving = true; hold(true); y.set(to, { instant: reduced() }); }
  export const go = (i: number) => { touched = true; drive(Math.max(0, Math.min(last, i))); };
  const let_go = () => { touched = true; if (driving) { driving = false; hold(false); } };
  $effect(() => { const now = y.current; if (!driving) return; list.scrollTop = now * list.clientHeight; if (now === y.target) { driving = false; hold(false); } });
  // Set from outside, it travels there. Set by scrolling, it already is.
  $effect(() => { const to = at; untrack(() => { if (to !== mine) { mine = to; go(to); } }); });
  function begin(node: HTMLElement) {
    list = node; node.scrollTop = untrack(() => at) * node.clientHeight; depth = untrack(() => at);
    // The next one leans in once, so you know it is there.
    const t = hint && !reduced() ? [setTimeout(() => { if (!touched) drive(depth + .07); }, 1400), setTimeout(() => { if (!touched) drive(Math.round(depth)); }, 1750)] : [];
    // One push of a wheel or trackpad is one step, however long it coasts afterwards.
    let sum = 0, last = 0, before = 0, taken = 0;
    const wheel = (e: WheelEvent) => { e.preventDefault(); const size = Math.abs(e.deltaY), quiet = e.timeStamp - last > 140, again = e.timeStamp - taken > 450 && size > before * 1.4 + 8; last = e.timeStamp; before = size; if (quiet || again) { sum = 0; taken = 0; } if (taken) return; sum += e.deltaY; if (Math.abs(sum) > 30) { taken = e.timeStamp; go(mine + Math.sign(sum)); } };
    node.addEventListener('wheel', wheel, { passive: false });
    const watch = new ResizeObserver(() => { node.scrollTop = mine * node.clientHeight; }); watch.observe(node);
    return { destroy() { t.forEach(clearTimeout); node.removeEventListener('wheel', wheel); watch.disconnect(); } };
  }
  function scroll() { depth = list.scrollTop / Math.max(1, list.clientHeight); const n = Math.round(depth); if (n !== mine) mine = at = n; }
  // A mouse can throw it too. Fingers use the page's own scrolling.
  let grab: { y: number; top: number; from: number; last: number; time: number; v: number; moved: boolean } | null = null;
  function down(e: PointerEvent) { let_go(); if (e.pointerType !== 'mouse' || e.button || (e.target as HTMLElement).closest('button, a')) return; grab = { y: e.clientY, top: list.scrollTop, from: Math.round(depth), last: e.clientY, time: e.timeStamp, v: 0, moved: false }; }
  function move(e: PointerEvent) { if (!grab) return; if (!grab.moved && Math.abs(e.clientY - grab.y) < 5) return; grab.moved = true; hold(true); grab.v = grab.v * .5 + (e.clientY - grab.last) / Math.max(1, e.timeStamp - grab.time) * .5; grab.last = e.clientY; grab.time = e.timeStamp; list.scrollTop = grab.top - (e.clientY - grab.y); }
  function up() { if (!grab) return; const g = grab; if (g.moved) { const far = depth - g.from; go(Math.abs(g.v) > .35 ? g.from - Math.sign(g.v) : Math.abs(far) > .25 ? g.from + Math.sign(far) : g.from); } setTimeout(() => grab = null); }
  function keys(e: KeyboardEvent) { if (e.target !== document.body && !(e.target as HTMLElement).closest?.('.feed') || document.querySelector('[aria-expanded=true][role=combobox]')) return; const by = ['ArrowDown', 'PageDown', 'j'].includes(e.key) ? 1 : ['ArrowUp', 'PageUp', 'k'].includes(e.key) ? -1 : 0; if (by) { e.preventDefault(); go(mine + by); } }
</script>
<svelte:window onpointermove={move} onpointerup={up} onpointercancel={up} onkeydown={keys} />
<div class="feed" class:framed role="group" aria-roledescription="feed" aria-label={label}>
  <div class="frame" data-hero-frame aria-hidden="true">{#each items as item, i (item.key)}{@const d = i - depth}{#if Math.abs(d) < (framed ? 2 : 1)}<div class="panel" data-hero-frame style:transform={`translate3d(0, calc(${d} * (100% + var(--feed-gap, 0px))), 0) scale(${framed ? 1 - Math.min(1, Math.abs(d)) * .06 : 1})`}><div class="slow" data-hero-frame style:transform={`translate3d(0, ${-d * (framed ? 16 : 32)}%, 0) scale(${framed ? 1.12 : 1})`}>{@render picture(item, i)}</div></div>{/if}{/each}</div>
  {@render veil?.()}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events -->
  <div class="list scroller" use:begin tabindex="0" role="region" aria-label={label} onscroll={scroll} onpointerdown={down} onclick={e => { if (!grab?.moved && !(e.target as HTMLElement).closest('button, a')) onpress?.(items[mine], e); }}>
    {#each items as item, i (item.key)}<section aria-label={item.label} inert={i !== at}>{@render words?.(item, i, i - depth)}</section>{/each}</div>
</div>
<style>
  .feed, .list, .panel, .slow { position: absolute; inset: 0; } .feed { overflow: clip; } .frame { position: absolute; inset: var(--feed-frame, 0); }
  .panel { overflow: hidden; background: #0b0e15; will-change: transform; } .framed .panel { border-radius: 32px; box-shadow: 0 30px 80px rgb(0 0 0 / .5); } .framed .panel::after { content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 1px rgb(255 255 255 / .16), inset 0 1.5px 1px -.5px rgb(255 255 255 / .5); }
  .slow { will-change: transform; } .slow > :global(img) { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; max-width: none; }
  .list { scroll-snap-type: y mandatory; outline: none !important; } section { position: relative; height: 100%; scroll-snap-align: start; scroll-snap-stop: always; }
</style>
