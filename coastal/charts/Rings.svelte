<!-- A habit as the rings of a tree. Every week adds one: a full week a wide one, a quiet week a thin one. It cannot break or start again, it only grows. -->
<script lang="ts">
  import { onCircle } from './data';
  let { values, on }: {
    /** One for each ring, the oldest in the middle. */
    values: number[];
    on?: number;
  } = $props();
  // by hand: the heart and the bark in a box of 100, and enough points for a round line
  const most = $derived(Math.max(1, ...values)), heart = 3, edge = 48, POINTS = 72;
  // A quiet week still takes a sliver, so there are always as many rings as weeks.
  const rings = $derived.by(() => {
    // by hand: a quiet week still shows, a full one is not twice as wide, and no ring is wider than 4.5
    const wide = values.map((value) => 0.32 + (value / most) ** 0.8), part = Math.min((edge - heart) / (wide.reduce((sum, one) => sum + one, 0) || 1), 4.5);
    let from = heart;
    // by hand: where a week counts as some, more and most
    return wide.map((one, i) => { const size = one * part, r = from + size / 2; from += size; return { r, size, tone: !values[i] ? 'none' : values[i] < most / 3 ? 'some' : values[i] < most / 1.6 ? 'more' : 'most' }; });
  });
  /** No tree is a circle. by hand: no tree grows a true circle: two slow waves, the second moved on a little with every ring */
  const line = (r: number) => Array.from({ length: POINTS }, (_, i) => { const share = i / POINTS, turn = share * 2 * Math.PI, at = onCircle(share, r * (0.965 + 0.022 * Math.sin(turn * 3 + 0.8) + 0.013 * Math.sin(turn * 5 + 2 + r * 0.05))); return `${at.x.toFixed(2)} ${at.y.toFixed(2)}`; }).join(' ');
</script>

<svg viewBox="0 0 100 100" aria-hidden="true">
  <!-- by hand: a little wood shows between two rings -->
  {#each rings as { r, size, tone }, i (i)}<polygon points={line(r)} data-i={i} data-tone={tone} class:on={on === i} stroke-width={size * 0.72} /><polygon class="reach" points={line(r)} data-i={i} stroke-width={size} />{/each}
  <circle cx="50" cy="50" r="1.500" />
</svg>

<style>
  svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; fill: none; }
  polygon { --mark: var(--fill-quiet); stroke: var(--mark); stroke-linejoin: round; pointer-events: none; }
  /* by hand: there is no step between quiet and half of the ink, so three times quiet */
  [data-tone='some'] { --mark: color-mix(in srgb, var(--ink) calc(3 * var(--opacity-quiet)), transparent); }
  [data-tone='more'] { --mark: color-mix(in srgb, var(--ink) var(--opacity-off), transparent); }
  [data-tone='most'] { --mark: color-mix(in srgb, var(--ink) var(--opacity-shade), transparent); }
  .on { stroke: var(--ink); }
  /* Also between two of them a pointer is on one. */
  .reach { stroke: transparent; pointer-events: stroke; }
  circle { fill: var(--ink); }
</style>
