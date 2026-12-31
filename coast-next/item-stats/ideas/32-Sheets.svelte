<!-- 32. The cover, cut by the evenings it took: a thick slice for a long one, a thin one for a few pages. What is left lies under them, dark. -->
<script lang="ts">
  import { Pic, Stage, Words, book, evenings, many, nights, page, pages, sum } from '../lib';
  const own = evenings.map((much, i) => ({ much, i, day: nights[i]!, from: sum(evenings.slice(0, i)) })).filter(({ much }) => much), whole = ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  const says = (at?: number) => (at === undefined ? { big: '19 pages an evening', line: '9 evenings so far, and 34 pages in the best of them' } : at === own.length ? { big: `${pages - page} pages`, line: 'Still ahead of you' } : { big: many(own[at]!.much, 'page'), line: `${whole[own[at]!.i % 7]}, up to page ${own[at]!.from + own[at]!.much}` });
</script>

<Stage no={32} name="Evening by evening" count={own.length + 1} tall {says}>
  {#snippet children({ w, h, box, phone, at })}
    {@const wide = Math.min(box.w * (phone ? 0.72 : 0.5), h * 0.9)}{@const x = w / 2 - wide / 2}{@const gap = 4}{@const room = h - gap * own.length}{@const high = wide * 1.5}{@const of = (dx: number) => ({ x: x + dx, y: 0, w: wide, h: Math.max(h, high) })}
    {#each own as { much, from, day, i: night }, i (night)}
      {@const dx = [-0.08, 0.05, -0.02, 0.1, -0.06, 0.03, -0.1, 0.07, 0][i]! * wide}{@const y = (from / pages) * room + i * gap}{@const thick = (much / pages) * room}
      <Pic art={book.art} x={x + dx} {y} w={wide} h={thick} of={of(dx)} at={i} n={i / 11} corner={8} aside={at !== undefined && at !== i} focus="50% 0" />
      {#if thick > 16}<Words x={x + dx - 12} y={y + thick / 2 - 8} text={day} side="end" quiet n={i / 11} />{/if}
    {/each}
    {@const y = (page / pages) * room + own.length * gap}<Pic art={book.art} {x} {y} w={wide} h={h - y} of={of(0)} at={own.length} n={0.9} shade={at === own.length ? 0.5 : 0.8} focus="50% 0" />
  {/snippet}
</Stage>
