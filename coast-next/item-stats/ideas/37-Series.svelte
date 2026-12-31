<!-- 37. The whole series standing next to each other, filled up to where you are, with everyone else at their page. -->
<script lang="ts">
  import { Pic, Stage, Who, book, books, face, page, pages } from '../lib';
  const all = books.filter(({ series }) => series === book.series).sort((a, b) => a.part - b.part), read = [page / pages, 0, 0], on = [{ who: 'Ana', in: 0, at: 0.12 }, { who: 'You', in: 0, at: page / pages }, { who: 'Joss', in: 1, at: 0.82 }, { who: 'Mira', in: 2, at: 0.61 }];
  const says = (at?: number) => (at === undefined ? { big: '1,035 pages to go', line: 'Page 168 of 1,203 in The Magicians. Mira is already in the last book' } : { big: all[at]!.name, line: at ? 'Still ahead of you' : '42% read' });
</script>

<Stage no={37} name="The whole series" count={3} tall low {says}>
  {#snippet children({ w, h, box, phone, at })}
    {@const gap = phone ? 8 : 24}{@const cw = Math.min((box.w - 2 * gap) / 3, h / 1.5)}{@const ch = Math.min(h, cw * (phone ? 2.4 : 1.5))}{@const x0 = w / 2 - (3 * cw + 2 * gap) / 2}{@const top = (h - ch) / 2}
    {#each all as { id, art }, i (id)}{@const x = x0 + i * (cw + gap)}{@const up = read[i]! * ch}{@const of = { x, y: top, w: cw, h: ch }}
      <Pic {art} {x} y={top} w={cw} h={ch} at={i} n={i / 4} shade={0.82} />
      {#if up}<Pic {art} {x} y={top + ch - up} w={cw} h={up} {of} at={i} n={0.2 + i / 4} aside={at !== undefined && at !== i} />{/if}
    {/each}
    {#each on as { who, in: i, at: far }, n (who)}<Who who={face(who)} x={x0 + i * (cw + gap) + cw / 2} y={top + ch * (1 - far)} size={phone ? 40 : 56} at={i} n={0.6 + n / 10} z={2} />{/each}
  {/snippet}
</Stage>
