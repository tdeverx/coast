<!-- 13. How you got through it: every evening is a pile of what you saw, and the road between two piles is as long as you waited. -->
<script lang="ts">
  import { Pic, Stage, Words, show, sum } from '../lib';
  const eps = show.episodes, nights = [{ day: 'Fri 3 Oct', own: [0] }, { day: 'Sat 4 Oct', own: [1, 2, 3] }, { day: 'Sun 5 Oct', own: [4, 5] }, { day: 'Thu 13 Nov', own: [6] }, { day: 'Sun 16 Nov', own: [7, 8, 9, 10, 11] }], waits = [0.02, 0.02, 0.2, 0.05];
  const says = (at?: number) => (at === undefined ? { big: '5 evenings', line: 'Season 1 in one weekend, 39 days of nothing, then five in a row' } : { big: `${nights[at]!.own.length} ${nights[at]!.own.length === 1 ? 'episode' : 'episodes'}`, line: `${nights[at]!.day}, from ${eps[nights[at]!.own[0]!]!.name}` });
</script>

<Stage no={13} name="How you got through it" count={nights.length} tall {says}>
  {#snippet svg({ h, box })}<path class="thread off comes" d="M{box.x} {h - 32}H{box.x + box.w}" />{/snippet}
  {#snippet children({ h, box, phone, at })}
    {@const w = (box.w * (1 - sum(waits))) / nights.length}{@const step = (h - 56) / 5}
    {#each nights as { day, own }, i (day)}
      {@const x = box.x + i * w + sum(waits.slice(0, i)) * box.w}
      {#each own as ep, n (ep)}<Pic art={eps[ep]!.art} {x} y={h - 48 - (n + 1) * step + 6} w={w - (phone ? 2 : 6)} h={step - 6} at={i} n={i / 5 + n / 12} corner={phone ? 12 : 20} aside={at !== undefined && at !== i} />{/each}
      <Words x={x + w / 2} y={h - 20} text={phone ? day.split(' ').slice(0, 1).join(' ') : day} n={i / 5} />
      {#if waits[i]! > 0.1}<Words x={x + w + (waits[i]! * box.w) / 2} y={h - 62} text={phone ? '39 days' : 'Nothing for 39 days'} quiet n={0.8} />{/if}
    {/each}
  {/snippet}
</Stage>
