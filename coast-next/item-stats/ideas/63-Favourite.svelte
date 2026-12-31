<!-- 63. The episode everyone would pick. The more of you did, the more room it takes. -->
<script lang="ts">
  import { Pic, Stage, Who, face, show, sum, useGlide } from '../lib';
  const picks: Record<number, string[]> = { 3: ['Ana'], 4: ['Joss'], 11: ['You', 'Mira', 'Devi'] }, eps = show.episodes, whose = (i: number) => picks[i] ?? [];
  let near = $state<number>();
  const shares = useGlide(() => eps.map((_, i) => (0.32 + whose(i).length * 1.5 + (near === i && !whose(i).length ? 1.2 : 0)) * 100));
  const says = (at?: number) => (at === undefined ? { big: 'The last one', line: 'You, Mira and Devi all picked the same episode. Joss picked another' } : { big: eps[at]!.name, line: whose(at).length ? `${whose(at).join(', ')} picked it` : 'Nobody’s favourite' });
</script>

<Stage no={63} name="Everyone’s favourite" count={12} tall says={(at) => { queueMicrotask(() => { near = at; }); return says(at); }}>
  {#snippet children({ h, box, phone, at })}
    {@const gap = phone ? 4 : 8}{@const all = sum(shares.now)}{@const long = phone ? h : box.w}{@const room = long - 11 * gap}
    {#each eps as { art }, i (i)}
      {@const from = (sum(shares.now.slice(0, i)) / all) * room + i * gap}{@const own = (shares.now[i]! / all) * room}
      <Pic {art} x={phone ? box.x : box.x + from} y={phone ? from : 0} w={phone ? box.w : own} h={phone ? own : h} at={i} n={i / 12} shade={whose(i).length || at === i ? 0 : 0.5} aside={at !== undefined && at !== i} />
      {#each whose(i) as who, n (who)}{@const size = phone ? 40 : 64}<Who who={face(who)} x={(phone ? box.x + 8 : box.x + from + 12) + size / 2 + n * size * 0.8} y={(phone ? from + own - 8 : h - 12) - size / 2} {size} at={i} n={0.7 + n / 10} z={5 - n} />{/each}
    {/each}
  {/snippet}
</Stage>
