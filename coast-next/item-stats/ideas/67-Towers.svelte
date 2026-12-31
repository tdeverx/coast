<!-- 67. The run as a street of towers: every issue as high as the stars you gave it. -->
<script lang="ts">
  import { Pic, Stage, Words, issues } from '../lib';
  const stars = [4, 3.5, 4, 4.5, 4, 5, 3, 3.5, 4, 4.5, 2.5, 5];
  const says = (at?: number) => (at === undefined ? { big: 'Sidekicks ends best', line: 'You gave issue 6 all five, and the very last one too' } : { big: `${stars[at]} stars`, line: `Issue ${at + 1}, ${issues[at]!.arc}` });
</script>

<Stage no={67} name="Your stars along the run" count={12} tall {says}>
  {#snippet children({ h, box, phone, at })}
    {@const per = phone ? 6 : 12}{@const lines = 12 / per}{@const gap = phone ? 6 : 10}{@const line = (h - (lines - 1) * 20) / lines}{@const w = (box.w - gap * (per - 1)) / per}
    {#each issues as { art }, i (i)}{@const high = 40 + ((stars[i]! - 2) / 3) * (line - 72)}{@const x = box.x + (i % per) * (w + gap)}{@const y = Math.floor(i / per) * (line + 20) + line - high}
      <Pic {art} {x} {y} {w} h={high} at={i} n={i / 12} corner={phone ? 12 : 20} aside={at !== undefined && at !== i} focus="50% 20%" />
      <Words x={x + w / 2} y={y - (phone ? 20 : 30)} text={String(stars[i])} role={phone ? 'small' : 'title'} n={0.3 + i / 12} z={2} />
    {/each}
  {/snippet}
</Stage>
