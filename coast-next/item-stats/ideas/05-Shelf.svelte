<!-- 5. Where it stands among everything you gave stars: as high as those, the best first, and this one turned round to face you. -->
<script lang="ts">
  import { Pic, Stage, Words, movie, titles } from '../lib';
  const own = 13, all = [...titles.slice(0, own), { id: 'own', name: movie.name, art: movie.tall }, ...titles.slice(own, 60)].map((title, i) => ({ ...title, stars: Math.max(0.5, Math.round((5 - Math.pow(i / 61, 1.15) * 4.4) * 2) / 2), place: i < 13 ? i + 1 : i === own ? 14 : 14 + Math.round((i - own) * 6.3) }));
  const says = (at?: number) => { const i = at ?? own, { name, stars, place } = all[i]!; return i === own ? { big: 'Number 14', line: `Of the 312 movies you gave stars. Between ${all[own - 1]!.name} and ${all[own + 1]!.name}` } : { big: name, line: `Number ${place}, you gave it ${stars}` }; };
</script>

<Stage no={5} name="Its place in your top list" count={all.length} {says}>
  {#snippet children({ h, box, phone, at })}
    {@const list = phone ? all.slice(0, 26) : all}{@const on = Math.min(at ?? own, list.length - 1)}{@const wide = (h - 28) * 0.62}{@const gap = phone ? 2 : 4}{@const thin = (box.w - wide) / (list.length - 1) - gap}
    {#each list as { id, art, stars }, i (id)}
      {@const x = box.x + i * (thin + gap) + (i > on ? wide - thin : 0)}{@const high = i === on ? h - 28 : ((h - 28) * 0.9 * stars) / 5}
      <Pic {art} {x} y={h - 28 - high} w={i === on ? wide : thin} h={high} at={i} n={i / list.length} corner={i === on ? 20 : 8} shade={i === on || i === own ? 0 : 0.25} />
      {#if i && list[i - 1]!.stars !== stars && !phone && stars % 1 === 0}<Words x={x} y={h - 18} text={`${stars} stars`} side="start" quiet n={i / list.length} />{/if}
    {/each}
  {/snippet}
</Stage>
