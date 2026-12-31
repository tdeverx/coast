<!-- 66. Who had it first, and everyone it went on to. The later someone came to it, the wider the arc. -->
<script lang="ts">
  import { Cut, Stage, Who, album, face, sector } from '../lib';
  const on = [{ who: 'Ana', at: 0, when: 'The day it came out, 30 July 2021' }, { who: 'You', at: 0.22, when: 'In October 2021, three months after Ana' }, { who: 'Mira', at: 0.45, when: 'In spring 2023' }, { who: 'Joss', at: 0.7, when: 'Last winter' }, { who: 'Devi', at: 1, when: 'Two weeks ago' }];
  const says = (at?: number) => (at === undefined ? { big: 'You have it from Ana', line: 'She had it on first. Devi is the newest, two weeks ago' } : { big: on[at]!.who, line: on[at]!.when });
</script>

<Stage no={66} name="Who it came from" count={on.length} tall low="half" {says}>
  {#snippet svg({ h, box, phone, at })}
    {@const size = phone ? 44 : 72}{@const foot = h - size / 2 - 4}{@const long = Math.min(box.w - size, (foot - 4) * 2)}{@const x0 = box.x + (box.w - long) / 2}{@const deep = phone ? 10 : 26}
    {#each on.slice(1) as { who, at: far }, i (who)}{@const r = (far * long) / 2}{@const x = x0 + r}<Cut art={album.art} d={sector(x, foot, Math.max(4, r - deep), r + 0, -0.25, 0.25)} x={x0} y={foot - long / 2} w={long} h={long} at={i + 1} n={0.2 + i / 5} aside={at !== undefined && at !== i + 1} />{/each}
  {/snippet}
  {#snippet children({ h, box, phone, at })}
    {@const size = phone ? 44 : 72}{@const foot = h - size / 2 - 4}{@const long = Math.min(box.w - size, (foot - 4) * 2)}{@const x0 = box.x + (box.w - long) / 2}{@const deep = phone ? 10 : 26}
    {#each on as { who, at: far }, i (who)}<Who who={face(who)} x={x0 + far * long - (i ? deep / 2 : -deep / 2)} y={foot} {size} at={i} n={i / 5} z={2} aside={at !== undefined && at !== i && i !== 0} />{/each}
  {/snippet}
</Stage>
