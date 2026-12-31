<!-- 7. The evening it takes up: start it at some time, and see where every scene falls and when you are done. -->
<script lang="ts">
  import { Segmented } from '../../../coastal';
  import { Cut, Stage, Words, clock, movie, polar, sector, useGlide } from '../lib';
  const { scenes, minutes } = movie, ends = scenes.map((_, i) => scenes[i + 1]?.at ?? minutes), from = 18, to = 26;
  let starts = $state('20'); const at = useGlide(() => [Number(starts)]);
  const says = (i?: number) => { const go = Number(starts); return i === undefined ? { big: `Done at ${clock(go + minutes / 60)}`, line: `If you start at ${clock(go)}. The last three times you began around 21:00` } : { big: clock(go + scenes[i]!.at / 60), line: scenes[i]!.name }; };
  const turn = (hour: number) => 0.75 + ((hour - from) / (to - from)) * 0.5;
</script>

{#snippet foot()}<Segmented label="When you start" options={['19', '20', '21', '22'].map((value) => ({ value, label: `${value}:00` }))} bind:value={starts} />{/snippet}
<Stage no={7} name="Your evening" count={scenes.length} {says} {foot} tall low>
  {#snippet svg({ w, h, box, at: on })}
    {@const r = Math.min(box.w / 2, h - 40)}{@const x = w / 2}{@const y = Math.min(h - 8, r + 32)}
    <path class="quiet comes" d={sector(x, y, r * 0.46, r, 0.75, 1.25)} />
    {#each scenes as { art, at: go }, i (i)}
      {@const a = turn(at.now[0]! + go / 60)}{@const b = turn(at.now[0]! + ends[i]! / 60)}{@const mid = polar(x, y, r * 0.73, (a + b) / 2)}
      <Cut {art} d={sector(x, y, on === i ? r * 0.4 : r * 0.46, r, a + 0.0008, b - 0.0008)} x={mid[0] - r * 0.33} y={mid[1] - r * 0.33} w={r * 0.66} h={r * 0.66} at={i} n={i / 12} aside={on !== undefined && on !== i} />
    {/each}
  {/snippet}
  {#snippet children({ w, h, box, phone })}
    {@const r = Math.min(box.w / 2, h - 40)}{@const y = Math.min(h - 8, r + 32)}
    {#each [18, 19, 20, 21, 22, 23, 24, 25, 26] as hour (hour)}{#if !phone || hour % 2 === 0}{@const p = polar(w / 2, y, hour === from || hour === to ? r * 0.4 : r + 16, turn(hour))}<Words x={p[0]} y={p[1] - (hour === from || hour === to ? 20 : 8)} text={clock(hour)} quiet />{/if}{/each}
  {/snippet}
</Stage>
