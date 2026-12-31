<!-- 62. Who saw it when. With everyone who has seen it a little more of it is there, from the day it came out to today. -->
<script lang="ts">
  import { Cut, Stage, Who, Words, face, movie } from '../lib';
  const on = [{ who: 'Joss', at: 0.02, when: 'On the first day, 22 April 2015' }, { who: 'You', at: 0.06, when: 'On the first weekend, 26 April 2015' }, { who: 'Mira', at: 0.34, when: 'In summer 2018' }, { who: 'Devi', at: 0.58, when: 'In March 2021' }, { who: 'Ana', at: 0.86, when: 'This January' }];
  const says = (at?: number) => (at === undefined ? { big: 'You were second', line: 'Four days after Joss. Ana only saw it this year' } : { big: on[at]!.who === 'You' ? 'You' : on[at]!.who, line: on[at]!.when });
</script>

<Stage no={62} name="Who saw it first" count={on.length} tall {says}>
  {#snippet svg({ h, box, phone, at })}
    {@const foot = h - 28}{@const pad = phone ? 44 : 80}{@const wide = Math.max(foot, box.w * 0.56)}{@const spots = on.map(({ at }, i) => box.x + Math.max(at * box.w, i * (phone ? 44 : 84)))}{@const top = (i: number) => foot - ((i + 1) / on.length) * (foot - pad)}
    {#each on as { who }, i (who)}{@const to = spots[i + 1] ?? box.x + box.w}<Cut art={movie.large} d="M{spots[i]} {foot}V{top(i) + 12}a12 12 0 0 1 12 -12H{to + 1}V{foot}Z" x={box.x} y={foot - wide} w={box.w} h={wide} at={i} n={i / 5} aside={at !== undefined && at !== i} />{/each}
  {/snippet}
  {#snippet children({ h, box, phone })}
    {@const foot = h - 28}{@const pad = phone ? 44 : 80}{@const size = phone ? 36 : 64}
    {#each on as { who, at: far }, i (who)}{@const x = box.x + Math.max(far * box.w, i * (phone ? 44 : 84))}<Who who={face(who)} x={x + size / 2} y={foot - ((i + 1) / on.length) * (foot - pad) - size / 2 - 8} {size} at={i} n={0.2 + i / 5} z={2} />{/each}
    <Words x={box.x} y={h - 20} text="April 2015" side="start" quiet n={0.2} /><Words x={box.x + box.w} y={h - 20} text="Today" side="end" quiet n={1} />
  {/snippet}
</Stage>
