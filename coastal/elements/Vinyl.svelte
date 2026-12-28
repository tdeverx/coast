<!--
  A whole record: every song is a ring as wide as it is long, the arm lies where it is now, and a press on a ring puts it down there. The songs stand beside it, one side of the record after the other.
  The ring and its line answer together, whichever of them is pointed at.
-->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { useAnswer } from '../materials/answer.svelte';
  import { useLink, useMotion } from '../materials/linked.svelte';
  import { resized } from '../materials/resized';
  import Cell from './Cell.svelte';
  import Cells from './Cells.svelte';
  import { gone } from './gone';
  import { clock } from './note';
  import Swap from '../materials/Swap.svelte';
  import Text from './Text.svelte';
  import { armOf, ringAt, ringsOf } from './vinyl';
  let { name, art, tracks, on, at = 0, turns = false, alone = false, onpick }: {
    name: string;
    /** The cover, which is its label too. */
    art: string;
    /** Its songs in order, and how long each is, in seconds. */
    tracks: { name: string; length: number }[];
    /** Which one is on, counted from 0. Without it the arm lies beside the record. */
    on?: number;
    /** Where that one is, in seconds. */
    at?: number;
    /** It plays, so it turns. */
    turns?: boolean;
    /** Only the record, as large as it fits in what it stands in, with one song named under it: the one pointed at, or else the one that is on. */
    alone?: boolean;
    onpick: (track: number) => void;
  } = $props();
  const link = useLink(), { share, follow } = useMotion(), answer = useAnswer(() => true, () => false);
  /** The song named under it. */
  const says = $derived(over ?? on);
  const rings = $derived(ringsOf(tracks.map(({ length }) => length)));
  let over = $state<number>(), narrow = $state(false), label = $state<HTMLElement>(), pace = 0, runs = false, turned = 0, rest = () => {};
  const arm = $derived(on === undefined ? armOf() : armOf(rings[on]!.out - (rings[on]!.out - rings[on]!.in) * Math.min(1, at / tracks[on]!.length)));
  /** by hand: a record goes round 33 times a minute */
  const ROUND = 33 / 60;
  $effect(() => {
    if (!turns || link.still || runs) return;
    runs = true;
    rest = link.glide((dt) => { turned = (turned + Math.min(dt, 0.1) * ROUND * pace) % 1; label?.style.setProperty('--turned', `${turned.toFixed(4)}turn`); return (runs = turns || pace > 0.01); }); // by hand: after a pause it does not jump
  });
  $effect(() => () => rest());
  const size: Attachment<HTMLElement> = (node) => resized(() => { const px = parseFloat(getComputedStyle(node).getPropertyValue('--size-panel')); narrow = node.clientWidth < 2 * px + px / 2; }, node);
  const find = (event: MouseEvent) => { const box = (event.currentTarget as HTMLElement).getBoundingClientRect(), x = event.clientX - box.left - box.width / 2, y = event.clientY - box.top - box.height / 2; return ringAt(rings, (Math.hypot(x, y) / box.width) * 200); }; // by hand: as wide as it is drawn in vinyl.ts
  /** The sides of the record: the first has as near to half of the time as there is a song that ends there. */
  const turn = $derived.by(() => { const all = tracks.reduce((sum, { length }) => sum + length, 0); let sum = 0; return tracks.findIndex(({ length }) => (sum += length) >= all / 2) + 1; });
  const sides = $derived([{ title: 'Side A', from: 0, list: tracks.slice(0, turn) }, { title: 'Side B', from: turn, list: tracks.slice(turn) }].filter(({ list }) => list.length));
  const row = (event: Event) => { const at = (event.target as Element).closest<HTMLElement>('[data-track]')?.dataset.track; over = at === undefined ? undefined : Number(at); };
</script>

<div class="vinyl" class:narrow class:alone {@attach size}>
  <div class="disc">
    <span class="grooves"></span>
    <svg viewBox="0 0 200 200" aria-hidden="true">
      {#each rings as ring, i (i)}<circle class="ring" cx="100" cy="100" r={(ring.in + ring.out) / 2} stroke-width={ring.out - ring.in} {@attach share('--on', () => on === i, 'refocus')} {@attach share('--near', () => over === i, 'carry')} />{/each}
    </svg>
    <span class="label" bind:this={label} {@attach share('--turning', () => turns, 'push', { hear: (now) => { pace = Math.max(0, now); } })}><img src={art} alt="" draggable="false" onerror={gone} /></span>
    <span class="hole"></span>
    <button class="hit" type="button" tabindex="-1" aria-label={over === undefined ? name : tracks[over]!.name} {@attach answer.watch} onpointermove={(event) => { over = find(event); }} onpointerleave={() => { over = undefined; }} onclick={(event) => { const to = find(event); if (to !== undefined) onpick(to); }}></button>
    <span class="arm" {@attach follow('--lies', () => arm, 'push', 'deg')}><span class="rod"></span><span class="head"></span><span class="foot"></span></span>
  </div>
  {#if alone}<div class="name"><Swap id={String(says)} what={says === undefined ? name : `${says + 1}. ${tracks[says]!.name}`}>{#snippet children(words)}<Text quiet={over === undefined} lines={1}>{words}</Text>{/snippet}</Swap></div>
  {:else}
  <!-- svelte-ignore a11y_no_static_element_interactions (it only hears which line is pointed at, each line is pressed by itself) -->
  <div class="songs" onpointerover={row} onpointerleave={() => { over = undefined; }} onfocusin={row} onfocusout={() => { over = undefined; }}>
    {#each sides as { title, from, list } (title)}<Cells {title}>{#each list as track, i (from + i)}<div data-track={from + i}><Cell label={track.name} value={clock(track.length)} pressed={on === from + i} onclick={() => onpick(from + i)} /></div>{/each}</Cells>{/each}
  </div>
  {/if}
</div>

<style>
  .vinyl { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, var(--size-panel)); align-items: start; gap: var(--space-section); padding-inline: 0; }
  .narrow { grid-template-columns: minmax(0, 1fr); }
  .disc { --turned: 0turn; position: sticky; top: var(--reach-blur); justify-self: center; width: min(100%, var(--width-wide), 100svh - 2 * var(--reach-blur)); aspect-ratio: var(--shape-square); border-radius: var(--radius-round); background: var(--canvas); }
  .narrow .disc { position: relative; top: 0; }
  .grooves { position: absolute; inset: 0; border-radius: var(--radius-round); background: conic-gradient(var(--fill-quiet), transparent, var(--fill-quiet), transparent, var(--fill-quiet)), repeating-radial-gradient(var(--fill-quiet) 0, transparent var(--size-line), var(--fill-quiet) var(--space-tight)); }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  /* by hand: a ring is only just there, comes up under a pointer, and is lightest while it is on */
  .ring { --on: 0; --near: 0; fill: none; stroke: var(--ink); stroke-opacity: calc(0.05 + max(0, var(--near)) * 0.16 + max(0, var(--on)) * 0.24); }
  .label { position: absolute; inset: 0; margin: auto; width: calc(100% * 0.3); height: calc(100% * 0.3); border-radius: var(--radius-round); overflow: hidden; transform: rotate(var(--turned)); } /* by hand: the label of a real one */
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .hole { position: absolute; inset: 0; margin: auto; width: var(--space-nest); height: var(--space-nest); border-radius: var(--radius-round); background: var(--canvas); }
  .hit { position: absolute; inset: 0; padding: 0; border: 0; border-radius: var(--radius-round); background: none; cursor: pointer; pointer-events: auto; }
  /* It hangs at the top right and swings in over the record. by hand: where, as in vinyl.ts */
  .arm { --lies: 0turn; position: absolute; left: calc(100% * 0.95); top: calc(100% * 0.06); width: 0; height: calc(100% * 0.56); transform-origin: top; transform: rotate(var(--lies)); pointer-events: none; } /* by hand: as said above */
  .rod { position: absolute; inset: 0 calc(-1 * var(--size-line)); border-radius: var(--radius-round); background: var(--ink); }
  .head { position: absolute; bottom: 0; left: calc(-1 * var(--space-nest)); width: var(--space-gap); height: var(--space-edge); border-radius: var(--radius-round); background: var(--ink); }
  .foot { position: absolute; top: calc(-1 * var(--space-gap)); left: calc(-1 * var(--space-gap)); width: calc(2 * var(--space-gap)); height: calc(2 * var(--space-gap)); border-radius: var(--radius-round); background: var(--ink); } /* by hand: a round foot, twice as wide as its half */
  /* It takes its size from what it stands in, which is a container. */
  .alone { grid-template-columns: minmax(0, 1fr); justify-items: center; align-content: center; gap: var(--space-edge); height: 100%; }
  .alone > .disc { position: relative; top: 0; width: min(100cqw - var(--space-section), 100cqh - var(--space-section) - var(--space-edge)); }
  .name { width: 100%; height: var(--space-section); text-align: center; }
  .songs { display: grid; gap: var(--space-gap); }
</style>
