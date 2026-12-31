<!-- 58. A running track with a lane for every time you started it, as far round as you got. -->
<script lang="ts">
  import { Cut, Stage, Who, game, you } from '../lib';
  const runs = [{ far: 1, says: 'First time, 2013', line: 'Finished after 21 hours' }, { far: 0.63, says: 'Second time, 2019', line: 'You stopped at the bridge, after 9 hours' }, { far: 0.4, says: 'This time', line: '12 hours, and slower than before' }], says = (at?: number) => (at === undefined ? { big: '40% round', line: 'Your third time. The first one is still the only one you finished' } : { big: `${Math.round(runs[at]!.far * 100)}% round`, line: `${runs[at]!.says}. ${runs[at]!.line}` });
  /** Where a runner is on a lane: straight, half round, straight, half round. It starts in the middle of the lower straight. */
  const spot = (t: number, x: number, y: number, s: number, r: number): [number, number] => { const all = 2 * s + 2 * Math.PI * r; let d = (t % 1) * all; if (d < s / 2) return [x - d, y + r]; d -= s / 2; if (d < Math.PI * r) { const a = Math.PI / 2 + d / r; return [x - s / 2 + Math.cos(a) * r, y + Math.sin(a) * r]; } d -= Math.PI * r; if (d < s) return [x - s / 2 + d, y - r]; d -= s; if (d < Math.PI * r) { const a = -Math.PI / 2 + d / r; return [x + s / 2 + Math.cos(a) * r, y + Math.sin(a) * r]; } return [x + s / 2 - (d - Math.PI * r), y + r]; };
  const stood = ([a, b]: [number, number], x: number, y: number, tall: boolean): [number, number] => (tall ? [x - (b - y), y + (a - x)] : [a, b]);
  const lane = (from: number, to: number, x: number, y: number, s: number, r: number, wide: number, tall: boolean) => { const n = Math.max(2, Math.ceil((to - from) * 120)), edge = (off: number) => Array.from({ length: n + 1 }, (_, i) => stood(spot(Math.min(0.99999, from + ((to - from) * i) / n), x, y, s, r + off), x, y, tall).map((v) => v.toFixed(1)).join(' ')); return `M${edge(wide / 2).join('L')}L${edge(-wide / 2).reverse().join('L')}Z`; };
</script>

<Stage no={58} name="Every time around" count={3} tall {says}>
  {#snippet svg({ w, h, box, phone, at })}
    {@const long = phone ? h : Math.min(box.w, h * 2.3)}{@const high = phone ? box.w : h}{@const band = phone ? 34 : h * 0.115}{@const gap = phone ? 5 : 8}{@const wide = phone ? high : long}
    {#each runs as { far }, i (i)}
      {@const r = high / 2 - band / 2 - i * (band + gap)}{@const s = long - high}
      <path class="quiet comes" d={lane(0, 1, w / 2, h / 2, s, r, band, phone)} data-at={i} style:--n={i / 4} />
      <Cut art={game.wide} d={lane(0, far, w / 2, h / 2, s, r, band, phone)} x={w / 2 - wide / 2} y={0} w={wide} {h} at={i} n={i / 4 + 0.2} aside={at !== undefined && at !== i} />
    {/each}
  {/snippet}
  {#snippet children({ w, h, box, phone, at })}
    {@const long = phone ? h : Math.min(box.w, h * 2.3)}{@const high = phone ? box.w : h}{@const band = phone ? 34 : h * 0.115}{@const gap = phone ? 5 : 8}{@const q = stood(spot(0.4, w / 2, h / 2, long - high, high / 2 - band / 2 - 2 * (band + gap)), w / 2, h / 2, phone)}
    <Who who={you} x={q[0]} y={q[1]} size={band + (phone ? 6 : 8)} at={2} n={0.9} z={2} aside={at !== undefined && at !== 2} />
  {/snippet}
</Stage>
