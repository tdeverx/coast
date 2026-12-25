<!-- A day as a clock with all of its hours, midnight at the top. In the middle stands what the chosen hour is mostly spent on. -->
<script lang="ts">
  import { useMotion } from '../materials/linked.svelte';
  import Swap from '../materials/Swap.svelte';
  import { onCircle } from './data';
  let { hours, on, art, marks = false }: {
    /** One number for each, from midnight on. */
    hours: number[];
    /** The chosen hour. Without one it is the busiest. */
    on?: number;
    art?: string;
    /** Says where 12, 6, 12 and 6 are, when it is big enough. */
    marks?: boolean;
  } = $props();
  const { follow } = useMotion();
  const most = $derived(Math.max(1, ...hours)), now = $derived(on ?? hours.indexOf(Math.max(...hours)));
</script>

<span class="clock">
  <svg viewBox="0 0 100 100" aria-hidden="true">
    <!-- by hand: a whole turn, in degrees -->
    {#each hours as value, hour (hour)}<g data-i={hour} transform={`rotate(${(hour / hours.length) * 360} 50 50)`}>
      <polygon points="43.500 0 56.500 0 53 26 47 26" />
      <!-- by hand: the longest hand reaches from the picture to the rim, in a box that is 100 across -->
      <line class:on={hour === now} x1="50" x2="50" y1="21" y2="2" {@attach follow('--long', () => 0.5 + (value / most) * 17, 'push', '')} />
    </g>{/each}
    <!-- by hand: the four quarters of a day, written as a clock says them, just inside the hands -->
    {#if marks}{#each [0, 6, 12, 18] as hour (hour)}{@const place = onCircle(hour / 24, 23.5)}<text x={place.x} y={place.y}>{hour % 12 || 12}</text>{/each}{/if}
  </svg>
  <span class="middle" class:marks><Swap by="fade" what={art}>{#snippet children(art)}<img src={art} alt="" draggable="false" />{/snippet}</Swap></span>
</span>

<style>
  .clock, svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  svg { overflow: visible; }
  polygon { fill: transparent; }
  /* Drawn from the inside out: as much of the line as the hour is long. */
  line { --long: 0; --mark: color-mix(in srgb, var(--ink) var(--opacity-off), transparent); stroke: var(--mark); stroke-width: 3.6; stroke-linecap: round; stroke-dasharray: var(--long) 100; pointer-events: none; }
  .on { stroke: var(--ink); }
  text { font: var(--text-small); fill: var(--ink); text-anchor: middle; dominant-baseline: central; scale: 0.4; transform-box: fill-box; transform-origin: center; }
  /* by hand: the picture ends where the hands begin, in the same box of 100 */
  .middle { position: absolute; inset: calc(100% * 0.31); border-radius: var(--radius-round); overflow: clip; pointer-events: none; }
  /* by hand: and a little further in where the hours are written */
  .middle.marks { inset: calc(100% * 0.34); }
  .middle > :global(.swap), .middle :global(.slot) { height: 100%; }
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
</style>
