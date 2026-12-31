<!-- 10. Who is in it, and everything else you saw them in, piled up on their heads. -->
<script lang="ts">
  import { Pic, Stage, Who, many, movie, titles } from '../lib';
  const much = [17, 9, 8, 13, 15, 6], cast = movie.cast.slice(0, 6).map((one, i) => ({ ...one, own: Array.from({ length: much[i]! }, (_, n) => titles[(i * 11 + n * 5) % titles.length]!) }));
  const says = (at?: number) => (at === undefined ? { big: 'Robert Downey Jr.', line: 'You saw 17 other titles with this one, and 15 with Scarlett Johansson' } : { big: cast[at]!.name, line: `${many(cast[at]!.own.length, 'other title')} you saw them in, last ${cast[at]!.own[0]!.name}` });
</script>

<Stage no={10} name="You know them from" count={cast.length} tall {says}>
  {#snippet children({ h, box, phone, at })}
    {@const gap = phone ? 8 : 24}{@const col = (box.w - gap * (cast.length - 1)) / cast.length}{@const face = Math.min(col, h * 0.2)}{@const wide = Math.min(col, h * 0.24)}{@const step = (h - face - 24 - wide * 0.62) / 17}
    {#each cast as { name, art, own }, i (name)}
      {@const x = box.x + i * (col + gap) + col / 2}
      {#each own as title, n (n)}<Pic art={title.art} x={x - wide / 2 + (((n * 7) % 5) - 2) * (phone ? 1 : 3)} y={h - face - 16 - wide * 0.62 - n * step} w={wide} h={wide * 0.62} turn={((n * 3) % 5) - 2} at={i} n={n / 17} corner={12} z={40 - n} aside={at !== undefined && at !== i} />{/each}
      <Who who={{ name, art }} {x} y={h - face / 2} size={face} at={i} z={50} aside={at !== undefined && at !== i} />
    {/each}
  {/snippet}
</Stage>
