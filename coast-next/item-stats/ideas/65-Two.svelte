<!-- 65. You on one side, a friend on the other, and every song between you. Where both are wide, the cover is whole. -->
<script lang="ts">
  import { Cut, Pic, Stage, Who, album, face, many, plays, round, tracks } from '../lib';
  const hers = [88, 20, 61, 70, 142, 33, 90, 21, 6, 44, 65, 120, 28, 71, 149, 52], most = Math.max(...plays, ...hers);
  const says = (at?: number) => (at === undefined ? { big: 'You agree on the last', line: 'Happier Than Ever is first for both of you. Getting Older is hers alone' } : { big: tracks[at]!.name, line: `You ${many(plays[at]!, 'time')}, Ana ${many(hers[at]!, 'time')}` });
</script>

<Stage no={65} name="You and Ana" count={tracks.length} tall {says}>
  {#snippet svg({ w, h, box, phone, at })}
    {@const size = phone ? 44 : 72}{@const step = h / tracks.length}{@const high = step - (phone ? 4 : 8)}{@const half = box.w / 2 - size - 12}{@const wide = Math.max(half * 2, h)}
    {#each tracks as _, i (i)}{@const a = Math.max(high, (plays[i]! / most) * half)}{@const b = Math.max(high, (hers[i]! / most) * half)}<Cut art={album.art} d={round(w / 2 - a - 1, i * step, a, high) + round(w / 2 + 1, i * step, b, high)} x={w / 2 - wide / 2} y={(h - wide) / 2} w={wide} h={wide} at={i} n={i / 16} aside={at !== undefined && at !== i} />{/each}
  {/snippet}
  {#snippet children({ w, h, box, phone })}
    {@const size = phone ? 44 : 72}{@const step = h / tracks.length}
    {#each tracks as _, i (i)}<Pic x={box.x + size} y={i * step} w={box.w - 2 * size} h={step} at={i} corner={0} n={3} />{/each}
    <Who who={face('You')} x={box.x + size / 2} y={h / 2} {size} n={0.4} /><Who who={face('Ana')} x={w - box.x - size / 2} y={h / 2} {size} n={0.4} />
  {/snippet}
</Stage>
