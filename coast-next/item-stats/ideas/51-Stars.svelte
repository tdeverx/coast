<!-- 51. What you unlocked, as a constellation in the order you found it. The rarer, the larger. The rest of the sky is still dark. -->
<script lang="ts">
  import { Cut, Stage, circle, dice, game, range, type Point } from '../lib';
  const names = ['Dishonored', 'The Escapist', 'Capturer', 'Vanished', 'Excommunication', 'Child Care', 'Art Dealer', 'Razor Rain', 'Tempest', 'Bodyguard', 'Food Chain', 'Cleaner', 'This Is Mine', 'Harm’s Way', 'Speed of Darkness', 'Hornets’ Nest'], share = [88, 71, 42, 38, 55, 40, 12, 24, 9, 21, 6, 47, 31, 14, 4, 18];
  const way: Point[] = [[0.05, 0.62], [0.12, 0.34], [0.19, 0.52], [0.24, 0.2], [0.31, 0.4], [0.35, 0.72], [0.42, 0.56], [0.47, 0.2], [0.55, 0.36], [0.6, 0.68], [0.67, 0.5], [0.71, 0.18], [0.79, 0.34], [0.83, 0.66], [0.9, 0.46], [0.96, 0.2]], any = dice(77), rest = range(16).map((): Point => [0.03 + any() * 0.94, 0.06 + any() * 0.88]);
  const says = (at?: number) => (at === undefined ? { big: '16 of 32 found', line: 'Your rarest is Speed of Darkness. Only 4% of all players have it' } : { big: names[at]!, line: `${share[at]}% of all players have it` });
</script>

<Stage no={51} name="Your constellation" count={16} tall {says}>
  {#snippet svg({ h, box, phone, at })}
    {@const place = ([a, b]: Point): Point => (phone ? [box.x + 24 + b * (box.w - 48) * 1.1 - 12, 24 + a * (h - 48)] : [box.x + a * box.w, 40 + b * (h - 80)])}{@const size = (i: number) => (phone ? 9 : 16) + (phone ? 17 : 40) * Math.pow(1 - share[i]! / 100, 3)}
    <path class="ahead comes" style:--n="0.8" d={rest.map((one) => { const [x, y] = place(one); return circle(x, y, phone ? 3 : 5); }).join('')} />
    {#each way.slice(1) as to, i (i)}{@const [ax, ay] = place(way[i]!)}{@const [bx, by] = place(to)}<path class="thread comes" class:aside={at !== undefined && at !== i && at !== i + 1} style:--n={(i + 1) / 16} d="M{ax} {ay}L{bx} {by}" />{/each}
    {#each way as one, i (i)}{@const [x, y] = place(one)}{@const r = size(i)}<path class="hole" d={circle(x, y, r + 5)} /><Cut art={game.wide} d={circle(x, y, r)} x={x - r * (1 + 1.6 * one[0])} y={y - r * 1.6} w={r * 4} h={r * 3} at={i} n={i / 16} aside={at !== undefined && at !== i} /><path class="hit" data-at={i} d={circle(x, y, r + 14)} />{/each}
  {/snippet}
</Stage>

<style>
  .hole { fill: var(--canvas); }
</style>
