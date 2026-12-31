<!-- 61. Every star the world gave it, as a range of hills cut out of the movie, and everyone you know standing at theirs. -->
<script lang="ts">
  import { Cut, Pic, Stage, Who, Words, face, movie, range, smooth, type Point } from '../lib';
  const world = [1, 1, 2, 4, 7, 12, 21, 28, 16, 8], most = Math.max(...world), on = [{ who: 'Ana', stars: 2.5 }, { who: 'Joss', stars: 3.5 }, { who: 'Devi', stars: 4 }, { who: 'You', stars: 4.5 }, { who: 'Mira', stars: 5 }];
  const says = (at?: number) => (at === undefined ? { big: 'You gave it 4.5', line: 'That is higher than 3 in 4 people on Trakt. Only Mira gave it more' } : { big: `${(at + 1) / 2} star${at === 1 ? '' : 's'}`, line: [on.filter(({ stars }) => stars * 2 - 1 === at).map(({ who }) => who).join(' and '), `${world[at]} in 100 on Trakt`].filter(Boolean).join(', and ') });
</script>

<Stage no={61} name="Where you all stand" count={10} tall {says}>
  {#snippet svg({ w, h, box, phone })}
    {@const foot = h - 28}{@const x = (i: number) => box.x + ((i + 0.5) / 10) * box.w}{@const y = (i: number) => foot - 14 - (world[i]! / most) * (foot - (phone ? 90 : 120))}
    {@const d = smooth([[0, foot - 8], ...range(10).map((i): Point => [x(i), y(i)]), [w, foot - 60]])}
    <Cut art={movie.large} d="M{d}V{foot}H0Z" x={0} y={foot - Math.max(h, w * 0.56)} {w} h={Math.max(h, w * 0.56)} />
  {/snippet}
  {#snippet children({ h, box, phone, at })}
    {@const foot = h - 28}{@const step = box.w / 10}{@const y = (i: number) => foot - 14 - (world[i]! / most) * (foot - (phone ? 90 : 120))}
    {#each range(10) as i (i)}<Pic x={box.x + i * step} y={0} w={step} h={foot} at={i} corner={0} aside={at !== i} shade={1} n={3} /><Words x={box.x + (i + 0.5) * step} y={h - 20} text={i % 2 ? String((i + 1) / 2) : '·'} quiet={at !== i} n={i / 10} />{/each}
    {#each on as { who, stars }, n (who)}{@const i = stars * 2 - 1}{@const size = phone ? 36 : 64}<Who who={face(who)} x={box.x + (i + 0.5) * step} y={y(i) - size / 2 + 6} {size} at={i} n={0.6 + n / 10} z={2} aside={at !== undefined && at !== i} />{/each}
  {/snippet}
</Stage>
