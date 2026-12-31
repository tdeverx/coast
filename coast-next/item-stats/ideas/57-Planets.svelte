<!-- 57. The games you play as planets, as large as the hours you gave them, with this one in the middle. -->
<script lang="ts">
  import { Cut, Stage, circle, game, games, many, polar, type Point } from '../lib';
  const own = games.slice(1).filter(({ hours }) => hours).slice(0, 6), turn = [0.23, 0.7, 0.42, 0.88, 0.07, 0.57], total = game.hours + own.reduce((n, { hours }) => n + hours, 0), all = [game, ...own];
  const says = (at?: number) => (at === undefined ? { big: `${Math.round((game.hours / total) * 100)} in 100 hours`, line: `You played ${total} hours this winter, and this took the most of them` } : { big: many(all[at]!.hours, 'hour'), line: all[at]!.name });
</script>

<Stage no={57} name="What turns around it" count={all.length} tall {says}>
  {#snippet svg({ w, h, box, phone, at })}
    {@const far = phone ? [0.68, 0.72, 0.8, 0.86, 0.93, 1] : [0.54, 0.6, 0.7, 0.8, 0.9, 1]}{@const x = w / 2}{@const y = h / 2}{@const flat = phone ? 1.12 : 0.42}{@const wide = phone ? box.w / 2 - 14 : box.w / 2 - 50}{@const unit = (phone ? h * 0.13 : h * 0.27) / Math.sqrt(game.hours)}
    {#each own as _, i (i)}<ellipse class="hair comes" style:--n={i / 8} cx={x} cy={y} rx={wide * far[i]!} ry={wide * far[i]! * flat} />{/each}
    {#each all as { id, tall, wide: art }, i (id)}
      {@const p = (i ? polar(0, 0, wide * far[i - 1]!, turn[i - 1]!) : [0, 0]) as Point}{@const px = x + p[0]}{@const py = y + p[1] * flat}{@const r = unit * Math.sqrt(all[i]!.hours)}
      <path class="hole" d={circle(px, py, r + 6)} /><Cut art={i ? tall : art} d={circle(px, py, r)} x={px - r} y={py - r} w={2 * r} h={2 * r} at={i} n={i / 7} aside={at !== undefined && at !== i} />
    {/each}
  {/snippet}
</Stage>

<style>
  .hole { fill: var(--canvas); }
</style>
