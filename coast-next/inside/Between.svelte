<!-- 9. Only where you are: the one before, the one you are in, the one after. Everything else is a number at either end. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Page, Text, screen } from '../../coastal';
  import Face from './Face.svelte';
  import Picture from './Picture.svelte';
  import Top from './Top.svelte';
  import { mine, placesOf, placeWords, type Inside, type Place } from './data.svelte';
  import { held, mix, near, useTurn } from './turn.svelte';
  import { up } from './up.svelte';
  let { inside }: { inside: Inside } = $props();
  const list = untrack(() => placesOf(inside)); let wide = $state(innerWidth);
  const size = $derived(screen.phone ? { w: wide - 112, h: inside.shape === 'wide' ? ((wide - 112) * 9) / 16 + 310 : 500 } : { w: Math.min(620, wide * 0.46), h: Math.min(620, wide * 0.46) * 9 / 16 + 190 }); // by hand: about half of the page is the one you are in
  const sides = $derived(screen.phone ? { before: 140, after: 140, gap: 16 } : { before: Math.min(220, wide * 0.15), after: Math.min(320, wide * 0.22), gap: 24 });
  const turn = useTurn({ count: () => list.length, step: () => size.w * 0.6, start: mine.at(inside) });
  /** Small before it, large in the middle, and half as large after it. */
  const lay = (off: number, node: HTMLElement) => {
    const { before, after, gap } = sides, w = off < 0 ? mix(size.w, before, -off) : mix(size.w, after, off), x = off < 0 ? mix(0, -(size.w + before) / 2 - gap, -off) - Math.max(0, -off - 1) * before * 0.3 : mix(0, (size.w + after) / 2 + gap, off) + Math.max(0, off - 1) * after * 0.3; // by hand: the ones after that go under it
    const s = w / size.w, far = Math.abs(off);
    node.style.transform = `translate(-50%, -50%) translateX(${x.toFixed(2)}px) scale(${s.toFixed(4)})`;
    node.style.opacity = Math.max(0, 1 - Math.max(0, far - 1)).toFixed(3); node.style.zIndex = String(10 - Math.round(far));
    node.style.setProperty('--words', Math.max(0, 1 - far * 2).toFixed(3));
  };
  const now = $derived(list[turn.at]!), open = (place: Place) => up.open({ inside, list, at: place.i });
  const key = (event: KeyboardEvent) => { if (event.defaultPrevented || up.now) return; const far = { ArrowRight: 1, ArrowLeft: -1 }[event.key]; if (far) { event.preventDefault(); turn.by(far); } };
  $effect(() => { void size; untrack(() => turn.again()); });
</script>

<svelte:window bind:innerWidth={wide} onkeydown={key} />
{#snippet top()}<Top {inside} covered={!!up.now} />{/snippet}
<Page hero={top}>
  <div class="all" style:--wide="{size.w}px" style:--high="{size.h}px" role="group" aria-label="Where you are" {@attach held({ x: turn })}>
    {#each near(list, turn.at, 2) as { one, i } (one.part.id)}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (the arrow keys do the same) -->
      <div class="card" {@attach turn.place(i, lay)} onclick={() => { if (i !== turn.at) turn.go(i); }}><div class="whole"><Face {inside} place={one} near={i === turn.at} onseen={() => turn.by(1)} /></div><div class="only" data-corner data-shape={inside.shape}><Picture {inside} part={one.part} /></div></div>
    {/each}
  </div>
  <div class="ends"><div><Button icon="left" label="{now.i} before" disabled={!now.i} onclick={() => open(list[Math.max(0, now.i - 1)]!)} /></div>{#if !screen.phone}<Text quiet>{turn.at === mine.at(inside) ? 'You are here' : placeWords(inside, now)}</Text>{/if}<div><Button icon="right" label="{list.length - 1 - now.i} to come" disabled={now.i === list.length - 1} onclick={() => open(list[Math.min(list.length - 1, now.i + 1)]!)} /></div></div>
</Page>

<style>
  .all { position: relative; height: var(--high); overflow-x: clip; touch-action: pan-y; cursor: grab; }
  .card { --words: 1; position: absolute; top: 50%; left: 50%; width: var(--wide); height: var(--high); will-change: transform; }
  .whole { opacity: var(--words); }
  .only { --corner: var(--radius); --side: var(--wide); position: absolute; top: 50%; left: 0; translate: 0 -50%; width: 100%; aspect-ratio: var(--shape-wide); overflow: hidden; opacity: calc(1 - var(--words)); pointer-events: none; }
  .only[data-shape='square'] { aspect-ratio: var(--shape-square); }
  .only[data-shape='poster'] { aspect-ratio: var(--shape-poster); }
  .ends { display: flex; align-items: center; justify-content: space-between; gap: var(--space-gap); padding-inline: var(--space-edge); }
</style>
