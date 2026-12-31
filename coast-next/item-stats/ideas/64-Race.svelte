<!-- 64. How everyone got through it, day by day. Your own way is the show itself, everyone else is a line. -->
<script lang="ts">
  import { Cut, Stage, Who, Words, face, range, show, smooth, type Point } from '../lib';
  const days = 28, all: { who: string; way: Point[] }[] = [{ who: 'Mira', way: [[0, 0], [1, 5], [2, 9], [3, 12]] }, { who: 'Joss', way: [[2, 0], [6, 1], [13, 3], [20, 5], [28, 6]] }, { who: 'Devi', way: [[5, 0], [9, 4], [16, 6], [22, 9], [28, 9]] }, { who: 'You', way: [[0, 0], [4, 3], [9, 4], [15, 7], [21, 8], [28, 9]] }];
  const says = (at?: number) => (at === undefined ? { big: 'You caught Joss', line: 'Mira was through in three days. You take one every three' } : [{ big: 'Mira', line: 'All 12 episodes in 3 days' }, { big: 'Joss', line: 'One a week, 6 to go' }, { big: 'Devi', line: 'Started later, now where you are' }, { big: 'You', line: '9 of 12, one every three days' }][at]!);
</script>

<Stage no={64} name="The race" count={4} tall {says}>
  {#snippet svg({ h, box, phone, at })}
    {@const foot = h - 28}{@const pad = phone ? 24 : 40}{@const place = ([day, seen]: Point): Point => [box.x + pad + (day / days) * (box.w - 2 * pad), foot - (seen / 12) * (foot - pad)]}{@const mine = all[3]!.way.map(place)}{@const end = mine.at(-1)!}{@const wide = (end[0] - mine[0]![0]) / 9}
    {#each range(9) as i (i)}{@const x = mine[0]![0] + i * wide}<clipPath id="race-{i}"><rect {x} y="0" width={wide - 2} height={foot} /></clipPath><g clip-path="url(#race-{i})"><Cut art={show.episodes[i]!.art} d="M{smooth(mine)}V{foot}H{mine[0]![0]}Z" {x} y={place([0, 9])[1]} w={wide} h={foot - place([0, 9])[1]} at={3} n={i / 9} aside={at !== undefined && at !== 3} /></g>{/each}
    {#each all as { who, way }, i (who)}{@const d = `M${smooth(way.map(place))}`}<path {d} class="thread comes" class:off={i !== 3 && at !== i} class:aside={at !== undefined && at !== i} style:--n={0.4 + i / 8} /><path {d} class="reach" data-at={i} />{/each}
  {/snippet}
  {#snippet children({ h, box, phone, at })}
    {@const foot = h - 28}{@const pad = phone ? 24 : 40}{@const size = phone ? 40 : 60}
    {#each all as { who, way }, i (who)}{@const [day, seen] = way.at(-1)!}<Who who={face(who)} x={box.x + pad + (day / days) * (box.w - 2 * pad) - (i === 2 ? size * 0.8 : 0)} y={foot - (seen / 12) * (foot - pad)} {size} at={i} n={0.7 + i / 8} z={i === 3 ? 3 : 2} aside={at !== undefined && at !== i} />{/each}
    <Words x={box.x} y={h - 20} text="1 December" side="start" quiet /><Words x={box.x + box.w} y={h - 20} text="Today" side="end" quiet n={1} />
  {/snippet}
</Stage>

<style>
  .reach { fill: none; stroke: transparent; stroke-width: var(--space-edge); pointer-events: stroke; }
</style>
