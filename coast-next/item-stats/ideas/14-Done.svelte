<!-- 14. When you are done: what is left, laid out over the evenings to come. More of them in one evening and they climb on each other. -->
<script lang="ts">
  import { Segmented } from '../../../coastal';
  import { Pic, Stage, Words, range, show, useGlide } from '../lib';
  const eps = show.episodes, seen = 3, left = eps.slice(seen), days = ['Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'], whole = ['Thursday', 'Friday', 'Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  let pace = $state('2'); const each = $derived(Number(pace)), nights = $derived(Math.ceil(left.length / each));
  const spots = useGlide(() => left.flatMap((_, i) => [Math.floor(i / each), i % each]));
  const says = (at?: number) => (at === undefined ? { big: `Done on ${whole[nights - 1]}`, line: `9 episodes left, 7h 20m. About ${Math.round((440 / nights) / 5) * 5} minutes an evening` } : { big: whole[Math.floor(at / each)]!, line: `Season ${left[at]!.season}, episode ${left[at]!.number}` });
</script>

{#snippet foot()}<Segmented label="How many an evening" options={[{ value: '1', label: 'One an evening' }, { value: '2', label: 'Two' }, { value: '3', label: 'Three' }]} bind:value={pace} />{/snippet}
<Stage no={14} name="When you’ll be done" count={left.length} {says} {foot}>
  {#snippet children({ h, box, phone, at })}
    {@const w = box.w / 9}{@const high = (h - 32) / 3}
    {#each range(9) as n (n)}<Pic x={box.x + n * w} y={0} w={w - (phone ? 3 : 8)} h={h - 32} corner={phone ? 12 : 20} n={n / 9} /><Words x={box.x + (n + 0.5) * w - 4} y={h - 20} text={days[n]!} quiet={n >= nights} n={n / 9} />{/each}
    {#each left as { art }, i (i)}<Pic {art} x={box.x + spots.now[i * 2]! * w} y={h - 32 - (spots.now[i * 2 + 1]! + 1) * high} w={w - (phone ? 3 : 8)} h={high - (phone ? 3 : 8)} at={i} n={0.3 + i / 14} corner={phone ? 12 : 20} aside={at !== undefined && at !== i} />{/each}
  {/snippet}
</Stage>
