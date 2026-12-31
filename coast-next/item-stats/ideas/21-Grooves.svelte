<!-- 21. The record itself: every song is a ring as wide as it is long, and as bright as you play it. -->
<script lang="ts">
  import { Cut, Stage, album, length, many, most, played, plays, sector, starts, tracks } from '../lib';
  const says = (at?: number) => (at === undefined ? { big: many(played, 'play'), line: `Worn out at the end: ${tracks[14]!.name}, 163 times` } : { big: many(plays[at]!, 'play'), line: `${at + 1}. ${tracks[at]!.name}` });
</script>

<Stage no={21} name="Worn in the grooves" count={tracks.length} tall low="half" {says}>
  {#snippet svg({ w, h, box, at })}
    {@const r = Math.min(box.w / 2, h - 8)}{@const x = w / 2}{@const y = r + 4}{@const inner = r * 0.3}{@const px = r - inner}
    <path d={sector(x, y, 0, r, -0.25, 0.25)} class="quiet comes" />
    {#each tracks as { long }, i (i)}
      {@const outer = r - starts[i]! * px}{@const deep = (long / length) * px}
      <g style:opacity={at === i ? 1 : 0.12 + 0.88 * Math.pow(plays[i]! / most, 0.8)}><Cut art={album.art} d={sector(x, y, outer - deep + 1.5, outer, -0.25, 0.25)} x={x - r} y={y - r} w={2 * r} h={2 * r} at={i} n={i / 16} aside={at !== undefined && at !== i} /></g>
    {/each}
    <Cut art={album.art} d={sector(x, y, 0, inner - 6, -0.25, 0.25)} x={x - inner} y={y - inner} w={inner * 2} h={inner * 2} n={0.9} />
  {/snippet}
</Stage>
