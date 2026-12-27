<!--
  A radio to tune: stations along one scale, and a needle that stays in the middle. Turned to one, it comes into its own size and its lines stand still. Between two there is only static.
  Drag it, flick it, press a station, or use the arrow keys.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { useAnswer } from '../materials/answer.svelte';
  import { resized } from '../materials/resized';
  import { useTurning } from '../materials/turning.svelte';
  import { gone } from './gone';
  import Text from './Text.svelte';
  type Station = { id: string; name: string; line?: string; art: string };
  let { label, stations, at = $bindable(0), onpick }: {
    /** For a screen reader. */
    label: string;
    stations: Station[];
    /** Which one it is tuned to, counted from 0. */
    at?: number;
    /** A press on the one it is tuned to. */
    onpick?: (station: Station) => void;
  } = $props();
  const answer = useAnswer(() => true, () => false);
  /** by hand: lines between one station and the next, and how large one is that is not tuned to */
  const LINES = 14, SMALL = 0.56;
  const places: HTMLElement[] = $state([]), marks: HTMLElement[] = $state([]);
  let line = $state<HTMLElement>(), wide = 1, hit = $state<HTMLElement>();
  const put = () => {
    const { value } = turn;
    line?.style.setProperty('--by', `${(-value * wide).toFixed(2)}px`);
    places.forEach((node, i) => { if (!node) return; const near = Math.max(0, 1 - Math.abs(i - value)); node.style.setProperty('--near', near.toFixed(3)); node.style.setProperty('--size', (SMALL + (1 - SMALL) * near).toFixed(3)); });
    // The nearer a station, the more its lines stand in one wave. Further off each is as high as it happens to be, and never twice the same.
    marks.forEach((node, i) => {
      if (!node) return;
      const place = i / LINES, far = Math.abs(place - value);
      if (far > 4) return; // by hand: past both sides of any screen
      const off = Math.abs(place - Math.round(place)), clear = Math.max(0, 1 - 2 * Math.abs(value - Math.round(value))), noise = Math.abs(Math.sin(i * 12.9898 + value * 78.233)); // by hand: numbers that never line up
      const wave = 0.18 + 0.82 * Math.max(0, 1 - 2 * off) ** 2; // by hand: how steep, and the lowest
      node.style.setProperty('--high', (wave * clear + (0.15 + 0.85 * noise) * (1 - clear)).toFixed(3)); // by hand: how low and how high it is when nothing is on
    });
  };
  const turn = useTurning({ start: untrack(() => at), count: () => stations.length, size: () => wide, write: put, lands: (to) => { at = to; } });
  $effect(() => { const to = at; untrack(() => { if (Math.round(turn.value) !== to) turn.to(to); }); });
  $effect(() => { void stations.length; untrack(put); });
  const size: Attachment<HTMLElement> = (node) => resized(() => { wide = parseFloat(getComputedStyle(node.querySelector('.place')!).width) || 1; put(); }, node);
  const key = (event: KeyboardEvent) => { const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key]; if (by) { event.preventDefault(); event.stopPropagation(); turn.by(by); } };
  const press = (event: MouseEvent) => {
    if (turn.dragged) return;
    const box = hit!.getBoundingClientRect(), by = event.detail ? Math.round((event.clientX - box.left - box.width / 2) / wide) : 0;
    if (by) turn.by(by); else onpick?.(stations[at]!);
  };
</script>

<div class="dial" {@attach size}>
  <div class="line" bind:this={line}>
    <div class="places">{#each stations as one, i (one.id)}<div class="place" bind:this={places[i]}>
      <span class="picture" data-corner><img src={one.art} alt="" draggable="false" onerror={gone} /><span class="dim"></span></span>
      <span class="words"><Text role="long" lines={1}>{one.name}</Text>{#if one.line}<Text quiet lines={1}>{one.line}</Text>{/if}</span>
    </div>{/each}</div>
    <div class="marks">{#each { length: (stations.length - 1) * LINES + 1 }, i (i)}<span class="mark" bind:this={marks[i]} {@attach (node) => { node.style.setProperty('--place', String(i / LINES)); }}></span>{/each}</div>
  </div>
  <span class="needle"></span>
  <button class="hit" type="button" bind:this={hit} aria-label={`${label}: ${stations[at]?.name}`} onclick={press} onkeydown={key} onpointerdown={turn.down} onpointermove={turn.move} onpointerup={turn.up} onpointercancel={turn.up} {@attach answer.watch}></button>
</div>

<style>
  /* by hand: a station is as wide as a panel, or as most of a phone */
  .dial { --station: min(var(--size-panel), 100vw * 0.72); position: relative; width: calc(100% + 2 * var(--space-edge)); overflow: hidden; contain: inline-size; margin-inline: calc(-1 * var(--space-edge)); } /* by hand: as said above */
  .line { --by: 0px; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-gap); transform: translateX(var(--by)); }
  .places { display: flex; margin-inline-start: calc(100% / 2 - var(--station) / 2); } /* by hand: the first one stands in the middle */
  .place { --near: 0; --size: 1; flex: none; display: grid; justify-items: center; gap: var(--space-gap); width: var(--station); }
  /* by hand: a little of it is still there when another one is on */
  .picture { --corner: var(--radius); --side: var(--station); position: relative; width: calc(var(--station) - 2 * var(--space-edge)); aspect-ratio: var(--shape-square); overflow: hidden; transform-origin: bottom; transform: scale(var(--size)); }
  img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
  .dim { position: absolute; inset: 0; background: color-mix(in srgb, var(--canvas) calc((1 - var(--near)) * 0.6 * 100%), transparent); } /* by hand: the shade, as in Look */
  .words { --stays: color-mix(in srgb, var(--canvas) calc(var(--near) * 100%), transparent); display: grid; gap: var(--space-tight); max-width: 100%; text-align: center; mask-image: linear-gradient(var(--stays), var(--stays)); }
  .marks { position: relative; height: calc(2 * var(--size-control)); } /* by hand: a wave has room to rise */
  .mark { --high: 0; --place: 0; position: absolute; bottom: 0; left: calc(100% / 2 + var(--place) * var(--station) - var(--size-line) / 2); width: var(--size-line); height: 100%; transform-origin: bottom; transform: scaleY(var(--high)); border-radius: var(--radius-round); background: color-mix(in srgb, var(--ink) calc(0.6 * 100%), transparent); } /* by hand: in the middle, and as much ink as quiet text */
  .needle { position: absolute; left: calc(100% / 2 - var(--size-line)); bottom: 0; width: calc(2 * var(--size-line)); height: calc(2 * var(--size-control) + var(--space-nest)); border-radius: var(--radius-round); background: var(--danger); } /* by hand: in the middle */
  .hit { position: absolute; inset: 0; padding: 0; border: 0; background: none; cursor: pointer; touch-action: pan-y; pointer-events: auto; }
</style>
