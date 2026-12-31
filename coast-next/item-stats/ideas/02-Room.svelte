<!-- 2. The movie as a landscape: as high as the room was loud, in the pictures of what was on. -->
<script lang="ts">
  import { reactions } from '../../../coastal';
  import { Cut, Stage, Words, clock, many, movie, range, smooth, type Point } from '../lib';
  const { scenes, minutes } = movie, loud = [9, 14, 11, 26, 38, 17, 96, 33, 52, 88, 61, 24], signs = [5, 5, 2, 1, 2, 0, 1, 4, 2, 5, 3, 0];
  const ends = scenes.map((_, i) => scenes[i + 1]?.at ?? minutes), all = loud.reduce((a, b) => a + b, 0);
  /** How loud a minute was. */
  const at = (t: number) => Math.max(...scenes.map(({ at }, i) => { const mid = (at + ends[i]!) / 2, wide = (ends[i]! - at) * 0.62; return loud[i]! * Math.exp(-(((t - mid) / wide) ** 2)); }));
  const says = (i?: number) => (i === undefined ? { big: many(all, 'reaction'), line: 'Over 3 parties. Loudest at Hulkbuster, an hour in' } : { big: scenes[i]!.name, line: `${many(loud[i]!, 'reaction')}, mostly ${reactions[signs[i]!]!.sign}, from ${clock(scenes[i]!.at / 60)}` });
</script>

<Stage no={2} name="Where the room got loud" count={scenes.length} {says}>
  {#snippet svg({ w, h, at: on })}
    {@const line = range(142).map((t): Point => [(t / minutes) * w, h - 12 - (at(t) / 96) * (h - 60)])}
    {@const d = `M${smooth(line)}L${w} ${h}L0 ${h}Z`}
    {#each scenes as { art, at: from }, i (i)}
      {@const x = (from / minutes) * w}{@const wide = ((ends[i]! - from) / minutes) * w}
      <Cut {art} {d} x={x} y={0} w={wide + 1} {h} at={i} n={i / 12} aside={on !== undefined && on !== i} />
    {/each}
  {/snippet}
  {#snippet children({ w, h, at: on })}{#each scenes as { at: from }, i (i)}{@const mid = (from + ends[i]!) / 2}{#if loud[i]! > 30 || on === i}<Words x={(mid / minutes) * w} y={h - 12 - (at(mid) / 96) * (h - 60) - 42} text={reactions[signs[i]!]!.sign} role="title" n={i / 12} />{/if}{/each}{/snippet}
</Stage>
