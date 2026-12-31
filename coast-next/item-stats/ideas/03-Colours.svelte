<!-- 3. The whole movie in one look: a line for every stretch of it, in the colour it had on the screen. Where someone points it is the movie again. -->
<script lang="ts">
  import { Pic, Stage, clamp, clock, movie } from '../lib';
  const { scenes, minutes, colours } = movie, ends = scenes.map((_, i) => scenes[i + 1]?.at ?? minutes);
  const says = (i?: number) => (i === undefined ? { big: '2h 21m', line: 'Every minute of it, in its own colour' } : { big: scenes[i]!.name, line: `${clock(scenes[i]!.at / 60)} to ${clock(ends[i]! / 60)}` });
</script>

<Stage no={3} name="Its colours" count={scenes.length} {says} needs="Taken from the pictures Jellyfin makes for scrubbing, which Coast doesn’t read yet">
  {#snippet svg({ w, h, at: on })}
    {#each scenes as { at: from }, i (i)}{@const x = (from / minutes) * w}{@const step = (((ends[i]! - from) / minutes) * w) / 16}
      <g class="comes" class:aside={on !== undefined && on !== i} style:--n={i / 12} data-at={i}>{#each colours[i]! as fill, n (n)}<rect x={x + n * step} y="0" width={step + 0.6} height={h} {fill} />{/each}</g>
    {/each}
  {/snippet}
  {#snippet children({ w, h, at: on })}{#if on !== undefined}{@const mid = ((scenes[on]!.at + ends[on]!) / 2 / minutes) * w}{@const wide = Math.min(w - 32, h * 1.5)}<Pic art={scenes[on]!.art} x={clamp(mid - wide / 2, 16, w - wide - 16)} y={h * 0.08} w={wide} h={h * 0.84} at={on} />{/if}{/snippet}
</Stage>
