<!-- 27. You and your friends as a meter: a light for every ten plays, all in the colours of the record. -->
<script lang="ts">
  import { Cut, Stage, Who, face, many, range, round } from '../lib';
  import { album } from '../lib';
  const by = [{ who: 'Ana', much: 214 }, { who: 'You', much: 163 }, { who: 'Mira', much: 131 }, { who: 'Noor', much: 88 }, { who: 'Joss', much: 52 }, { who: 'Devi', much: 40 }, { who: 'Theo', much: 9 }].map((one) => ({ ...one, much: Math.round(one.much * 5.16) }));
  const says = (at?: number) => (at === undefined ? { big: 'Second place', line: `Ana played it ${by[0]!.much - by[1]!.much} times more than you did` } : { big: many(by[at]!.much, 'play'), line: by[at]!.who });
</script>

<Stage no={27} name="Who plays it most" count={by.length} tall {says}>
  {#snippet svg({ h, box, phone, at })}
    {@const gap = phone ? 6 : 16}{@const w = (box.w - gap * (by.length - 1)) / by.length}{@const room = h - (phone ? 52 : 68)}{@const step = room / 24}{@const most = by[0]!.much}
    {#each by as { who, much }, i (who)}
      {@const x = box.x + i * (w + gap)}{@const on = Math.max(1, Math.round((much / most) * 24))}{@const bar = (n: number) => round(x, room - (n + 1) * step, w, step * 0.66)}
      <path class="quiet comes" d={range(24 - on).map((n) => bar(on + n)).join('') || 'M0 0'} style:--n={i / 7} data-at={i} />
      <Cut art={album.art} d={range(on).map(bar).join('')} x={box.x} y={(room - box.w) / 2} w={box.w} h={Math.max(box.w, room)} at={i} n={i / 7} aside={at !== undefined && at !== i} />
    {/each}
  {/snippet}
  {#snippet children({ h, box, phone, at })}{@const gap = phone ? 6 : 16}{@const w = (box.w - gap * (by.length - 1)) / by.length}{@const size = phone ? 38 : 52}{#each by as { who }, i (who)}<Who who={face(who)} x={box.x + i * (w + gap) + w / 2} y={h - size / 2} {size} at={i} n={i / 7} aside={at !== undefined && at !== i} />{/each}{/snippet}
</Stage>
