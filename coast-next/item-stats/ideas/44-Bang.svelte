<!-- 44. Your months with comics, as loud as they were: a bang for each, as large as the number you read. -->
<script lang="ts">
  import { Cut, Stage, dice, issues, many, polygon, range, star, type Point } from '../lib';
  const months = ['July', 'August', 'September', 'October', 'November', 'December'], much = [3, 9, 4, 1, 14, 6], art = [6, 11, 4, 1, 2, 3], any = dice(21), wild = months.map(() => range(28).map(() => 0.86 + any() * 0.28));
  const says = (at?: number) => (at === undefined ? { big: '37 issues since July', line: 'Most of them in November, when you began Young Avengers' } : { big: many(much[at]!, 'issue'), line: `In ${months[at]}` });
  const bang = (x: number, y: number, r: number, i: number) => polygon(star(x, y, r, 14, 0.7).map(([px, py], n): Point => [x + (px - x) * wild[i]![n]!, y + (py - y) * wild[i]![n]!]));
</script>

<Stage no={44} name="Your loudest months" count={6} tall {says}>
  {#snippet svg({ h, box, phone, at })}
    {@const spot = phone ? [[0.2, 0.12], [0.68, 0.2], [0.24, 0.4], [0.86, 0.45], [0.42, 0.7], [0.78, 0.87]] : [[0.08, 0.6], [0.25, 0.38], [0.41, 0.72], [0.505, 0.3], [0.685, 0.5], [0.885, 0.55]]}{@const top = phone ? box.w * 0.36 : h * 0.5}
    {#each months as _, i (i)}{@const x = box.x + spot[i]![0]! * box.w}{@const y = spot[i]![1]! * h}{@const r = top * Math.sqrt(much[i]! / 14)}
      <Cut art={issues[art[i]!]!.art} d={bang(x, y, r, i)} x={x - r * 1.14} y={y - r * 1.14} w={r * 2.28} h={r * 2.28} at={i} n={i / 7} aside={at !== undefined && at !== i} fit="xMidYMin slice" />
      <path class="hole comes" class:aside={at !== undefined && at !== i} data-at={i} style:--n={0.15 + i / 7} d={bang(x, y, r * (much[i]! < 3 ? 0.6 : 0.42), i)} />
    {/each}
  {/snippet}
  {#snippet children({ h, box, phone })}
    {@const spot = phone ? [[0.2, 0.12], [0.68, 0.2], [0.24, 0.4], [0.86, 0.45], [0.42, 0.7], [0.78, 0.87]] : [[0.08, 0.6], [0.25, 0.38], [0.41, 0.72], [0.505, 0.3], [0.685, 0.5], [0.885, 0.55]]}
    {#each months as month, i (month)}<span class="count comes" style:--n={0.2 + i / 7} style:left="{box.x + spot[i]![0]! * box.w}px" style:top="{spot[i]![1]! * h}px" style:font-size="{(phone ? 56 : 112) * Math.sqrt(much[i]! / 14)}px">{much[i]}</span>{/each}
  {/snippet}
</Stage>

<style>
  .hole { fill: var(--canvas); }
  .count { position: absolute; transform: translate(-50%, -50%); font: var(--text-hero); letter-spacing: var(--tracking-tight); pointer-events: none; }
</style>
