<!-- 26. A dot for every time a song of it was on. After a thousand of them you can see what it is. -->
<script lang="ts">
  import { Stage, circle, dice, dots } from '../lib';
  const N = 35, loose = 216, any = dice(5), order = dots.album.map((fill, i) => ({ fill, i, late: any() })), flying = new Set([...order].sort((a, b) => b.late - a.late).slice(0, loose).map(({ i }) => i)), off = order.map(() => [any(), any()] as const);
  const says = () => ({ big: 'Nearly there', line: '1,009 plays in 5 years. 216 more and the cover is whole' });
</script>

<Stage no={26} name="One dot a play" tall low {says}>
  {#snippet svg({ w, h, phone })}
    {@const step = h / N}{@const x = w / 2 - h / 2}
    {#each order as { fill, i, late } (i)}
      {@const away = flying.has(i)}{@const px = x + ((i % N) + 0.5) * step}{@const py = (Math.floor(i / N) + 0.5) * step}
      {#if away}{#if !phone}<path {fill} class="comes" style:--strong="var(--opacity-off)" style:--n={0.5 + late / 2} d={circle(px + Math.sign(off[i]![0] - 0.5) * (h * 0.62 + Math.pow(off[i]![1], 2) * (w / 2 - h * 0.4)), py + (off[i]![1] - 0.5) * h * 0.1, step * 0.3)} />{/if}{:else}<path {fill} class="comes" style:--n={late} d={circle(px, py, step * 0.46)} />{/if}
    {/each}
  {/snippet}
</Stage>
