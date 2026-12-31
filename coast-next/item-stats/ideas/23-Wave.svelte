<!-- 23. The whole record as one wave: loud where you play it, quiet where you skip. -->
<script lang="ts">
  import { Cut, Stage, album, length, many, most, played, plays, round, tracks, type Rect } from '../lib';
  const says = (at?: number) => (at === undefined ? { big: 'You skip the middle', line: `${tracks[8]!.name} is left out most, ${tracks[14]!.name} never` } : { big: `${Math.round((plays[at]! / played) * 100)}% of all plays`, line: `${at + 1}. ${tracks[at]!.name}, ${many(plays[at]!, 'time')}` });
  /** A line for every few seconds, under each other where the songs meet. */
  const lines = (box: Rect, h: number, step: number) => { const all = Math.floor(box.w / step); let at = 0; return tracks.map(({ long }, i) => { const own = Math.max(2, Math.round((long / length) * all)), from = at; at += own; return Array.from({ length: own }, (_, n) => { const t = (n + 0.5) / own, share = (0.06 + 0.94 * (plays[i]! / most)) * Math.pow(Math.sin(Math.PI * (0.08 + t * 0.84)), 0.6) * (0.72 + 0.28 * Math.sin((from + n) * 2.7) * Math.sin((from + n) * 0.9)); return { x: box.x + (from + n) * step, high: Math.max(step * 0.6, share * h) }; }); }); };
</script>

<Stage no={23} name="Loud and quiet" count={tracks.length} {says}>
  {#snippet svg({ h, box, phone, at })}
    {@const step = phone ? 4 : 9}
    {#each lines(box, h, step) as own, i (i)}<Cut art={album.art} d={own.map(({ x, high }) => round(x, (h - high) / 2, step * 0.6, high)).join('')} x={box.x} y={(h - box.w) / 2} w={box.w} h={Math.max(box.w, h)} at={i} n={i / 16} aside={at !== undefined && at !== i} /><rect class="hit" data-at={i} x={own[0]!.x} y="0" width={own.length * step} height={h} />{/each}
  {/snippet}
</Stage>
