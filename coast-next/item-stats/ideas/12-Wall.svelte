<!-- 12. All of it on one wall: a line for every season, and every episode as large as you liked it. -->
<script lang="ts">
  import { Pic, Stage, Words, show } from '../lib';
  const stars = [4, 4, 3, 5, 4.5, 4, 3.5, 4, 2.5, 4.5, 4, 5], eps = show.episodes;
  const says = (at?: number) => (at === undefined ? { big: '4.1 on average', line: 'Two episodes got all five, and 1893 the least' } : { big: String(stars[at]), line: `Season ${eps[at]!.season}, episode ${eps[at]!.number}: ${eps[at]!.name}` });
</script>

<Stage no={12} name="Every episode, as large as its stars" count={12} tall {says}>
  {#snippet children({ h, box, phone, at })}
    {@const gap = phone ? 6 : 16}{@const cols = phone ? 3 : 6}{@const lines = 12 / cols}{@const w = (box.w - gap * (cols - 1)) / cols}{@const high = (h - gap * (lines - 1)) / lines}
    {#each eps as { art }, i (i)}
      {@const s = 0.34 + 0.66 * ((stars[i]! - 2.5) / 2.5)}{@const x = box.x + (i % cols) * (w + gap) + (w * (1 - s)) / 2}{@const y = Math.floor(i / cols) * (high + gap) + (high * (1 - s)) / 2}
      <Pic {art} {x} {y} w={w * s} h={high * s} at={i} n={i / 12} shade={0.3} aside={at !== undefined && at !== i} />
      <Words x={x + (w * s) / 2} y={y + (high * s) / 2 - (s > 0.6 && !phone ? 29 : 12)} text={String(stars[i])} role={s > 0.6 && !phone ? 'hero' : 'title'} n={i / 12} z={2} />
    {/each}
  {/snippet}
</Stage>
