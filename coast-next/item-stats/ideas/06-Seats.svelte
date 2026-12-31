<!-- 6. Everyone you know in one cinema. The more they liked it the nearer they sit, and an empty seat is someone to ask along. -->
<script lang="ts">
  import { Cut, Pic, Stage, Who, face, friends, movie, range } from '../lib';
  const sat: Record<string, [row: number, seat: number, says: string]> = { Mira: [0, 2, 'Gave it 5, in 2018'], You: [0, 4, 'You gave it 4.5'], Devi: [1, 5, 'Gave it 4, last month'], Rowan: [1, 2, 'Gave it 4, in 2015'], Joss: [2, 7, 'Gave it 3.5, in 2018'], Theo: [2, 3, 'Gave it 3.5, in 2020'], Ana: [3, 8, 'Gave it 2.5, last year'] };
  const names = Object.keys(sat).filter((name) => name === 'You' || friends.some((one) => one.name === name)), rows = [6, 8, 10, 12];
  const says = (at?: number) => (at === undefined ? { big: `${names.length - 1} of ${friends.length} friends`, line: `They have seen it. The front row loved it. ${friends.filter(({ name }) => !sat[name]).slice(0, 2).map(({ name }) => name).join(' and ')} haven’t yet` } : { big: names[at]!, line: sat[names[at]!]![2] });
</script>

<Stage no={6} name="The cinema" count={names.length} tall {says}>
  {#snippet svg({ w, h, box })}{@const wide = Math.min(box.w, h * 1.5)}{@const x = w / 2}<Cut art={movie.wide} d="M{x - wide * 0.3} 0H{x + wide * 0.3}L{x + wide * 0.26} {h * 0.3}Q{x} {h * 0.35} {x - wide * 0.26} {h * 0.3}Z" x={x - wide * 0.3} y={0} w={wide * 0.6} h={h * 0.35} />{/snippet}
  {#snippet children({ w, h, box, phone, at })}
    {@const wide = Math.min(box.w, h * 1.9)}
    {#each rows as many, r (r)}
      {@const y = h * 0.45 + r * h * 0.145}{@const own = wide * (0.62 + r * 0.115)}{@const size = Math.min(own / many - (phone ? 2 : 10), h * 0.115)}
      {#each range(many) as s (s)}
        {@const off = (s - (many - 1) / 2) / (many / 2)}{@const x = w / 2 + (off * own) / 2}{@const top = y - off * off * h * 0.05}{@const i = names.findIndex((name) => sat[name]![0] === r && sat[name]![1] === s)}
        <Pic x={x - size / 2} y={top - size / 2} w={size} h={size} corner={size * 0.36} n={(r * 3 + s) / 24} turn={off * -9} at={i < 0 ? undefined : i} />
        {#if i >= 0}<Who who={face(names[i]!)} {x} y={top} size={size * 0.9} at={i} n={0.4 + i / 12} aside={at !== undefined && at !== i} />{/if}
      {/each}
    {/each}
  {/snippet}
</Stage>
