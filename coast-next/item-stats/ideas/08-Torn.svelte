<!-- 8. In how many goes you saw it: the picture torn where you stopped, and as far apart as you stayed away. -->
<script lang="ts">
  import { Cut, Stage, Words, clock, dice, long, movie, polygon, range, sum, type Point } from '../lib';
  const goes = [{ from: 0, to: 38, when: 'Friday 13 November, 23:10' }, { from: 38, to: 62, when: 'Saturday 14 November, 13:40' }, { from: 62, to: 141, when: 'Tuesday 17 November, 20:15' }], away = [{ share: 0.05, says: '14 hours' }, { share: 0.13, says: '3 days' }];
  const says = (at?: number) => (at === undefined ? { big: '3 sittings', line: 'The last time you saw it, over 5 days' } : { big: long(goes[at]!.to - goes[at]!.from), line: `${goes[at]!.when}. From ${clock(goes[at]!.from / 60)} to ${clock(goes[at]!.to / 60)}` });
  const tear = (seed: number) => { const any = dice(seed); return range(19).map(() => (any() - 0.5) * 26); }, tears = [tear(4), tear(9)];
</script>

<Stage no={8} name="Where you stopped" count={goes.length} {says}>
  {#snippet svg({ h, box, at, phone })}
    {@const room = box.w * (1 - sum(away.map(({ share }) => share)))}{@const px = room / 141}{@const k = phone ? 0.4 : 1}
    {#each goes as { from, to }, i (i)}
      {@const off = box.x + sum(away.slice(0, i).map(({ share }) => share)) * box.w}{@const a = off + from * px}{@const b = off + to * px}
      {@const edge = (x: number, t?: number[]): Point[] => (t ? t.map((n, j): Point => [x + n * k, (j / 18) * h]) : [[x, 0], [x, h]])}
      <Cut art={movie.large} d={polygon([...edge(a, tears[i - 1]), ...edge(b, tears[i]).reverse()])} x={off} y={0} w={room} {h} at={i} n={i / 3} aside={at !== undefined && at !== i} />
    {/each}
  {/snippet}
  {#snippet children({ h, box })}
    {@const room = box.w * (1 - sum(away.map(({ share }) => share)))}
    {#each away as { share, says }, i (i)}{#if share * box.w > 60}<Words x={box.x + sum(away.slice(0, i).map((one) => one.share)) * box.w + (goes[i]!.to / 141) * room + (share * box.w) / 2} y={h / 2 - 8} text={says} n={0.8} z={2} />{/if}{/each}
  {/snippet}
</Stage>
