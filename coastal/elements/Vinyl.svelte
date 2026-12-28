<!--
  A record, as large as it fits in what it stands in: every song is a ring as wide as it is long, and the arm lies where it is now. A press on a ring puts it down there.
  Under it stands one song: the one pointed at, or else the one that is on.
-->
<script lang="ts">
  import { useAnswer } from '../materials/answer.svelte';
  import { useLink, useMotion } from '../materials/linked.svelte';
  import Swap from '../materials/Swap.svelte';
  import { gone } from './gone';
  import Text from './Text.svelte';
  import { armOf, ringAt, ringsOf } from './vinyl';
  let { name, art, tracks, on, at = 0, turns = false, onpick }: {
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
    /** Someone put the arm down on another song. Without it the record is only there to see. */
    onpick?: (track: number) => void;
  } = $props();
  const link = useLink(), { share, follow } = useMotion(), answer = useAnswer(() => true, () => false);
  const rings = $derived(ringsOf(tracks.map(({ length }) => length)));
  let over = $state<number>(), label = $state<HTMLElement>(), pace = 0, runs = false, turned = 0, rest = () => {};
  const pointed = $derived(over !== undefined && over < tracks.length ? over : undefined);
  /** The song named under it. */
  const says = $derived(pointed ?? on);
  const ring = $derived(on === undefined ? undefined : rings[on]);
  const arm = $derived(ring ? armOf(ring.out - (ring.out - ring.in) * Math.min(1, at / (tracks[on!]!.length || 1))) : armOf());
  /** by hand: a record goes round 33 times a minute */
  const ROUND = 33 / 60;
  $effect(() => {
    if (!turns || link.still || runs) return;
    runs = true;
    rest = link.glide((dt) => { turned = (turned + Math.min(dt, 0.1) * ROUND * pace) % 1; label?.style.setProperty('--turned', `${turned.toFixed(4)}turn`); return (runs = turns || pace > 0.01); }); // by hand: after a pause it does not jump
  });
  $effect(() => () => rest());
  const find = (event: MouseEvent) => { const box = (event.currentTarget as HTMLElement).getBoundingClientRect(), x = event.clientX - box.left - box.width / 2, y = event.clientY - box.top - box.height / 2; return ringAt(rings, (Math.hypot(x, y) / box.width) * 200); }; // by hand: as wide as it is drawn in vinyl.ts
</script>

<div class="vinyl" role="group" aria-label={name}><div class="whole">
  <div class="disc">
    <span class="grooves"></span>
    <svg viewBox="0 0 200 200" aria-hidden="true">
      {#each rings as ring, i (i)}<circle class="ring" cx="100" cy="100" r={(ring.in + ring.out) / 2} stroke-width={ring.out - ring.in} {@attach share('--on', () => on === i, 'refocus')} {@attach share('--near', () => pointed === i, 'carry')} />{/each}
    </svg>
    <span class="label" bind:this={label} {@attach share('--turning', () => turns, 'push', { hear: (now) => { pace = Math.max(0, now); } })}><img data-cover src={art} alt="" draggable="false" onerror={gone} /></span>
    <span class="hole"></span>
    {#if onpick}<button class="hit" data-hit type="button" tabindex="-1" aria-label={pointed === undefined ? name : tracks[pointed]!.name} {@attach answer.watch} onpointermove={(event) => { over = find(event); }} onpointerleave={() => { over = undefined; }} onclick={(event) => { const to = find(event); if (to !== undefined) onpick(to); }}></button>{/if}
    <span class="arm" {@attach follow('--lies', () => arm, 'push', 'deg')}><span class="rod"></span><span class="head"></span><span class="foot"></span></span>
  </div>
  <div class="name"><Swap id={String(says)} what={says === undefined ? name : tracks.length > 1 ? `${says + 1}. ${tracks[says]!.name}` : tracks[says]!.name}>{#snippet children(words)}<Text quiet={pointed === undefined} lines={1}>{words}</Text>{/snippet}</Swap></div>
</div></div>

<style>
  .vinyl { container-type: size; width: 100%; height: 100%; }
  .whole { display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; align-content: center; gap: var(--space-edge); height: 100%; }
  .disc { position: relative; width: min(100cqw - var(--space-section), 100cqh - var(--space-section) - var(--space-edge)); aspect-ratio: var(--shape-square); border-radius: var(--radius-round); background: var(--canvas); }
  .grooves { position: absolute; inset: 0; border-radius: var(--radius-round); background: conic-gradient(var(--fill-quiet), transparent, var(--fill-quiet), transparent, var(--fill-quiet)), repeating-radial-gradient(var(--fill-quiet) 0, transparent var(--size-line), var(--fill-quiet) var(--space-tight)); }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  /* by hand: a ring is only just there, comes up under a pointer, and is lightest while it is on */
  .ring { --on: 0; --near: 0; fill: none; stroke: var(--ink); stroke-opacity: calc(0.05 + max(0, var(--near)) * 0.16 + max(0, var(--on)) * 0.24); }
  .label { --turned: 0turn; position: absolute; inset: 0; margin: auto; width: calc(100% * 0.3); height: calc(100% * 0.3); border-radius: var(--radius-round); overflow: hidden; transform: rotate(var(--turned)); } /* by hand: the label of a real one */
  .hole { position: absolute; inset: 0; margin: auto; width: var(--space-nest); height: var(--space-nest); border-radius: var(--radius-round); background: var(--canvas); }
  .hit { border-radius: var(--radius-round); }
  /* It hangs at the top right and swings in over the record. by hand: where, as in vinyl.ts */
  .arm { --lies: 0turn; position: absolute; left: calc(100% * 0.95); top: calc(100% * 0.06); width: 0; height: calc(100% * 0.56); transform-origin: top; transform: rotate(var(--lies)); pointer-events: none; } /* by hand: as said above */
  .rod { position: absolute; inset: 0 calc(-1 * var(--size-line)); border-radius: var(--radius-round); background: var(--ink); }
  .head { position: absolute; bottom: 0; left: calc(-1 * var(--space-nest)); width: var(--space-gap); height: var(--space-edge); border-radius: var(--radius-round); background: var(--ink); }
  .foot { position: absolute; top: calc(-1 * var(--space-gap)); left: calc(-1 * var(--space-gap)); width: calc(2 * var(--space-gap)); height: calc(2 * var(--space-gap)); border-radius: var(--radius-round); background: var(--ink); } /* by hand: a round foot, twice as wide as its half */
  .name { width: 100%; height: var(--space-section); text-align: center; }
</style>
