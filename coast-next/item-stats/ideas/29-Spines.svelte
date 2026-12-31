<!-- 29. Everything the artist made, on your shelf: the back of each as wide as the time you gave it. -->
<script lang="ts">
  import { Pic, Stage, album, albums } from '../lib';
  const own = albums.filter(({ by }) => by === album.by).sort((a, b) => a.year - b.year), hours: Record<string, number> = { 'Happier Than Ever': 48, 'Hit Me Hard and Soft': 36, 'dont smile at me': 17, 'bad guy': 6, 'everything i wanted': 8, 'bury a friend': 3, 'you should see me in a crown': 2, 'ocean eyes (the remixes)': 4 };
  const all = own.map((one) => ({ ...one, much: hours[one.name] ?? 27 })), mine = all.findIndex(({ id }) => id === album.id);
  const says = (at?: number) => { const one = all[at ?? mine]!; return at === undefined ? { big: '48 of 151 hours', line: 'More than any other record she made, and three times her first' } : { big: `${one.much} hours`, line: `${one.name}, ${one.year}` }; };
</script>

<Stage no={29} name="Among her other records" count={all.length} low="half" {says}>
  {#snippet children({ h, box, phone, at })}
    {@const on = at ?? mine}{@const gap = phone ? 3 : 6}{@const face = Math.min(h, box.w * 0.5)}{@const rest = box.w - face - gap * (all.length - 1)}{@const sum = all.reduce((n, { much }, i) => n + (i === on ? 0 : much + 6), 0)}
    {#each all as { id, name, art }, i (id)}
      {@const wide = (n: number) => (n === on ? face : ((all[n]!.much + 6) / sum) * rest)}{@const x = box.x + all.slice(0, i).reduce((n, _, j) => n + wide(j) + gap, 0)}{@const w = wide(i)}
      <Pic {art} {x} y={h - face} {w} h={face} at={i} n={i / 9} corner={i === on ? 20 : 8} shade={i === on ? 0 : 0.35} />
      {#if i !== on && w > 26}<span class="name comes" data-at={i} style:left="{x + w / 2}px" style:top="{h - face / 2}px" style:--n={i / 9} style:max-width="{face - 24}px">{name}</span>{/if}
    {/each}
  {/snippet}
</Stage>

<style>
  .name { position: absolute; font: var(--text-title); letter-spacing: var(--tracking-tight); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; transform: translate(-50%, -50%) rotate(-90deg); }
</style>
