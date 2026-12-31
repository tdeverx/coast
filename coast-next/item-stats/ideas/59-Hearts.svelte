<!-- 59. A heart for every hour of the story. Yours are full, the ones ahead are empty. -->
<script lang="ts">
  import { Cut, Stage, game, heart, range } from '../lib';
  const all = 30, done = 12, parts = ['the prison and the sewers', 'High Overseer Campbell', 'the Golden Cat', 'the royal physician'], says = (at?: number) => (at === undefined ? { big: '12 of 30 hours', line: 'The story, for most people. 18 hearts to go' } : { big: `Hour ${at + 1}`, line: at < done ? `You played ${parts[Math.floor(at / 3)]}` : 'Still ahead of you' });
</script>

<Stage no={59} name="A heart an hour" count={all} {says}>
  {#snippet svg({ w, h, box, phone, at })}
    {@const cols = phone ? 5 : 10}{@const rows = all / cols}{@const step = Math.min(box.w / cols, h / rows)}{@const across = Math.min(box.w / cols, step * 1.3)}{@const s = step * 0.86}{@const spot = (i: number) => [w / 2 + ((i % cols) - (cols - 1) / 2) * across, h / 2 + (Math.floor(i / cols) - (rows - 1) / 2) * step + s * 0.03] as const}
    {#each range(all) as i (i)}{@const [x, y] = spot(i)}{#if i < done}<Cut art={game.wide} d={heart(x, y, s)} x={w / 2 - (cols / 2) * across} y={h / 2 - (rows / 2) * step} w={cols * across} h={Math.ceil(done / cols) * step} at={i} n={i / all} aside={at !== undefined && at !== i} />{:else}<path class="quiet comes" class:ahead={at === i} d={heart(x, y, s)} data-at={i} style:--n={i / all} />{/if}{/each}
  {/snippet}
</Stage>
