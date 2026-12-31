<!-- 60. Your hours as land: the weeks run to the right, the day runs down, and it is highest where you play the most. -->
<script lang="ts">
  import { Cut, Stage, Words, clock, game, range, rings } from '../lib';
  const hills = [{ x: 0.2, y: 0.78, a: 0.11, b: 0.13, high: 0.62 }, { x: 0.42, y: 0.3, a: 0.09, b: 0.12, high: 0.45 }, { x: 0.66, y: 0.7, a: 0.15, b: 0.17, high: 1 }, { x: 0.9, y: 0.42, a: 0.07, b: 0.14, high: 0.5 }];
  const land = (x: number, y: number) => hills.reduce((n, one) => n + one.high * Math.exp(-(((x - one.x) / one.a) ** 2) - ((y - one.y) / one.b) ** 2), 0) + 0.035 * Math.sin(x * 23 + y * 9) * Math.sin(y * 17), levels = [0.07, 0.17, 0.29, 0.42, 0.56, 0.7, 0.84].map((level) => rings(land, level));
  const tops = ['Late in October, around ten', 'One morning in November', 'In December, around nine at night', 'Between the days, after lunch'], hours = [3, 1.5, 6, 1.5], says = (at?: number) => (at === undefined ? { big: 'Highest in December', line: 'Around nine at night. Four hills, and the sea is where you played something else' } : { big: `${hours[at]} hours`, line: tops[at]! });
</script>

<Stage no={60} name="The land of it" count={4} tall {says} needs="Steam only gives the total. Hours of the day are there once Coast compares the totals every day">
  {#snippet svg({ h, box, at })}
    {@const high = h - 28}
    {#each levels as d, i (i)}<g transform="translate({box.x} 0)"><g style:opacity={0.16 + i * 0.14}><Cut art={game.wide} d={d(box.w, high)} x={0} y={0} w={box.w} h={high} n={i / 8} /></g><path class="hair comes" style:--n={i / 8} d={d(box.w, high)} /></g>{/each}
    {#each hills as { x, y, a, b }, i (i)}<ellipse class="hit" data-at={i} cx={box.x + x * box.w} cy={y * high} rx={a * box.w * 1.3} ry={b * high * 1.3} />{#if at === i}<circle class="ink" cx={box.x + x * box.w} cy={y * high} r="6" />{/if}{/each}
  {/snippet}
  {#snippet children({ h, box })}{#each ['October', 'November', 'December'] as month, i (month)}<Words x={box.x + ((i + 0.5) / 3) * box.w} y={h - 18} text={month} quiet n={0.6} />{/each}{#each range(3) as i (i)}<Words x={box.x} y={(i / 2) * (h - 52)} text={clock(6 + i * 9)} side="start" quiet n={0.8} />{/each}{/snippet}
</Stage>
