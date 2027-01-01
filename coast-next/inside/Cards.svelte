<!-- The cards you swipe between. What was pressed comes up large, the ones beside it peek in, and going on past the last of a season is the first of the next. A pull down, Escape or a press beside it puts it back where it stood. -->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { Blurred, Button, Cell, Shade, Swap, Text, screen } from '../../coastal';
  import { springClock, useLink, useMotion } from '../../coastal/materials/linked.svelte';
  import Face from './Face.svelte';
  import Whole from './Whole.svelte';
  import Ticks from './Ticks.svelte';
  import type { Place } from './data.svelte';
  import { held, near, useTurn, type Follows } from './turn.svelte';
  import type { Brought } from './up.svelte';
  let { what, onclose }: { what: Brought; onclose: () => void } = $props();
  const { inside, list, full } = untrack(() => what), link = useLink(), { fade } = useMotion();
  let wide = $state(innerWidth), high = $state(innerHeight), stage = $state<HTMLElement>(), open = $state(false), leaves = false;
  const shape = inside.shape, size = $derived.by(() => {
    if (full) return { w: screen.phone ? wide - 56 : Math.min(960, wide - 240), h: high - 2 * (screen.phone ? 76 : 84) }; // by hand: clear of both strips, with an edge of the ones beside it in sight
    const edge = 76, room = high - 2 * (screen.phone ? 72 : 84) - 44, words = 250; // by hand: clear of the strip above and the line below, and what the words of a card take
    if (screen.phone) return { w: Math.round(wide - edge), h: Math.min(room, shape === 'wide' ? Math.round(((wide - edge) * 9) / 16) + 290 : 600) };
    if (shape !== 'wide') { const h = Math.min(room, 680); return { w: Math.round(h * 0.66), h }; }
    const w = Math.round(Math.min(720, wide - 240, ((room - words + 90) * 16) / 9)); return { w, h: Math.min(room, Math.round((w * 9) / 16) + words - 60) };
  });
  const gap = $derived(screen.phone ? 8 : 24), turn = useTurn({ count: () => list.length, step: () => size.w + gap, start: what.at, on: 'push', onturn: (i) => what.onturn?.(list[i]!) });
  const now = $derived(list[turn.at]!), several = $derived(new Set(list.map(({ g }) => g)).size > 1), whole = $derived(!what.name);

  // It comes from what was pressed: as wide as that, and only as much of it as was there.
  const clock = springClock('carry'); let from: DOMRect | undefined, pulled = 0, halt = () => {};
  const lay = (off: number, node: HTMLElement) => {
    const far = Math.abs(off), one = Math.max(0, 1 - far), here = Math.min(1, Math.max(0, clock.value)), scale = 1 - 0.1 * Math.min(1, far); // by hand: the next one is a little further away
    let x = off * (size.w + gap) - (full && screen.phone ? (Math.sign(off) * (1 - scale) * size.w) / 2 : 0), y = pulled * one, s = scale, clip = 0;
    if (from && far < 0.5) {
      const box = stage!.getBoundingClientRect(), share = 1 - clock.value;
      x += (from.x + from.width / 2 - (box.x + box.width / 2)) * share; s *= 1 + (from.width / size.w - 1) * share;
      const tall = size.h * s, cut = from.height / (from.width / size.w); clip = Math.max(0, size.h - cut) * Math.max(0, share);
      y += (from.y - (box.y + (box.height - tall) / 2)) * share;
    } else x += Math.sign(off) * (1 - here) * size.w * 0.3; // by hand: the ones beside it come in after it
    node.style.transform = `translate(-50%, -50%) translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${(s * (1 - Math.min(0.2, pulled / 2000) * one)).toFixed(4)})`;
    node.style.clipPath = clip > 0.5 ? `inset(0 0 ${clip.toFixed(1)}px round 20px)` : '';
    node.style.opacity = far < 0.5 && from ? '1' : (here * (1 - 0.4 * Math.min(1, far))).toFixed(3);
    node.style.zIndex = String(10 - Math.round(far));
  };
  const move = (to: number, done?: () => void) => { halt(); if (link.still) clock.set(to); clock.to(to, stage!); halt = link.run((dt) => { const on = clock.step(dt); if (to && !on) from = undefined; if (!to) pulled *= 0.8; turn.again(); if (!on) done?.(); return on; }); };
  onMount(() => {
    from = what.from?.()?.getBoundingClientRect(); open = true; turn.again(); move(1);
    const root = document.documentElement, before = root.style.overflow; root.style.overflow = 'hidden'; stage!.focus({ preventScroll: true });
    return () => { root.style.overflow = before; halt(); };
  });
  const leave = () => { if (leaves) return; leaves = true; open = false; const back = what.back?.(now) ?? (turn.at === what.at ? what.from?.() : undefined), box = back?.getBoundingClientRect(); from = box && box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth ? box : undefined; move(0, onclose); };
  let start = 0;
  const pull: Follows = { grab() { start = pulled; halt(); }, move(px) { pulled = Math.max(0, start + px); turn.again(); }, drop() { if (pulled > size.h / 6) leave(); else { const first = pulled, back = springClock('carry', 'px'); back.to(1, stage!); halt = link.run((dt) => { const on = back.step(dt); pulled = on ? first * (1 - back.value) : 0; turn.again(); return on; }); } } };
  $effect(() => { void size; untrack(() => turn.again()); });
  const group = (g: number) => turn.go(list.findIndex((one) => one.g === g));
  const key = (event: KeyboardEvent) => {
    const far = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (full && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) { event.preventDefault(); stage!.querySelector('article:not([inert]) .scroll')?.scrollBy({ top: event.key === 'ArrowDown' ? size.h / 3 : -size.h / 3, behavior: link.still ? 'instant' : 'smooth' }); return; }
    if (far) turn.by(far); else if (event.key === 'Escape') leave(); else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { const g = now.g + (event.key === 'ArrowDown' ? 1 : -1); if (list.some((one) => one.g === g)) group(g); } else return;
    event.preventDefault(); event.stopPropagation();
  };
  const press = (place: Place, event: MouseEvent) => { event.stopPropagation(); const i = list.indexOf(place); if (i !== turn.at) turn.go(i); };
</script>

<svelte:window bind:innerWidth={wide} bind:innerHeight={high} onkeydowncapture={key} />
{#snippet groups()}{#each [...new Set(list.map(({ group }) => group))] as one (one.name)}<Cell label={one.name} value={String(one.parts.length)} pressed={one === now.group} onclick={() => group(list.find((place) => place.group === one)!.g)} />{/each}{/snippet}

<div class="up" role="dialog" aria-modal="true" aria-label={inside.name} data-greys>
  <div class="ground" {@attach fade(() => open, 'push')}>
    <Swap what={now.part} id={now.part.art ?? inside.id} by="fade">{#snippet children(part)}<div class="colours">{#if part.art ?? inside.back}<Blurred art={part.art ?? inside.back!} />{/if}</div>{/snippet}</Swap>
    <Shade /><Shade />
  </div>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (Escape does the same) -->
  <div class="stage" class:full bind:this={stage} tabindex="-1" role="group" aria-label={inside.many} style:--wide="{size.w}px" style:--high="{size.h}px" onclick={leave} {@attach held({ x: turn, y: full ? undefined : pull, wheel: full ? 'flat' : 'x' })}>
    {#each near(list, turn.at, full ? 1 : 2) as { one, i } (one.part.id)}
      <!-- svelte-ignore a11y_no_static_element_interactions (the arrow keys do the same) -->
      <div class="card" {@attach turn.place(i, lay)} onclick={(event) => press(one, event)}>{#if full}<Whole {inside} place={one} near={i === turn.at} onclose={leave} />{:else}<Face {inside} place={one} near={i === turn.at} onseen={() => turn.by(1)} />{/if}</div>
    {/each}
  </div>
  <div class="foot" {@attach fade(() => open, 'push')}>
    {#if several && whole}<Button label={now.group.name} menu={groups} />{:else if what.name}<Text>{what.name}, {turn.at + 1} of {list.length}</Text>{/if}
    {#if whole}<Ticks {inside} group={now.group} at={now.p} ongo={(p) => turn.go(list.findIndex(({ g, p: one }) => g === now.g && one === p))} />{/if}
  </div>
</div>

<style>
  .up { position: fixed; inset: 0; z-index: 1; pointer-events: auto; user-select: none; -webkit-user-select: none; } /* by hand: over the page, in its own layer */
  .ground, .colours { position: absolute; inset: 0; overflow: hidden; }
  .ground { background: var(--canvas); opacity: 0; visibility: hidden; }
  .ground > :global(.swap) { position: absolute; inset: 0; }
  .stage { position: absolute; inset: 0; overflow: hidden; outline: none; touch-action: none; cursor: grab; }
  .full { touch-action: pan-y; cursor: auto; }
  .stage:not(.full):active { cursor: grabbing; }
  .card { position: absolute; top: 50%; left: 50%; will-change: transform; }
  .foot { position: absolute; inset: auto var(--space-edge) var(--space-edge); display: flex; align-items: center; justify-content: center; gap: var(--space-gap); min-height: var(--size-control); pointer-events: none; opacity: 0; visibility: hidden; }
  .foot > :global(*) { pointer-events: auto; }
</style>
