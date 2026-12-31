<!-- 16. Everyone in it, as large as their part. -->
<script lang="ts">
  import { Stage, Who, many, packed, show } from '../lib';
  const much = [12, 11, 10, 6, 9, 5, 6], cast = show.cast.slice(0, 6).map((one, i) => ({ ...one, much: much[i]! })).sort((a, b) => b.much - a.much);
  const says = (at?: number) => { if (at === undefined) return { big: 'Loki, of course', line: 'Tom Hiddleston is the only one in all 12 episodes' }; const one = cast[at]!; return { big: one.name, line: `${one.as}, in ${one.much === 12 ? 'every episode' : `${many(one.much, 'episode')} of 12`}` }; };
</script>

<Stage no={16} name="Who it is about" count={cast.length} tall {says}>
  {#snippet children({ w, h, box, phone, at })}
    {@const flat = Math.min(1, (h / box.w) * 1.1)}{@const own = packed(cast.map(({ much }) => Math.pow(much, 0.75) * 10), 4, phone ? 1.15 : flat)}
    {@const x0 = Math.min(...own.map(({ x, r }) => x - r))}{@const x1 = Math.max(...own.map(({ x, r }) => x + r))}{@const y0 = Math.min(...own.map(({ y, r }) => y - r))}{@const y1 = Math.max(...own.map(({ y, r }) => y + r))}{@const k = Math.min(box.w / (x1 - x0), h / (y1 - y0))}
    {#each cast as { name, art }, i (name)}<Who who={{ name, art }} x={w / 2 + (own[i]!.x - (x0 + x1) / 2) * k} y={h / 2 + (own[i]!.y - (y0 + y1) / 2) * k} size={own[i]!.r * 2 * k} at={i} n={i / 7} aside={at !== undefined && at !== i} />{/each}
  {/snippet}
</Stage>
