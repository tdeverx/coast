<!-- 31. The book from its side: a line for every page. What you read has the cover in it, what is left is still paper. -->
<script lang="ts">
  import { Cut, Pic, Stage, Words, book, chapterOf, chapters, page, pages, range } from '../lib';
  const says = (at?: number) => { if (at === undefined) return { big: '234 pages to go', line: 'You are on page 168 of 402, in chapter 11' }; const { from, long, no } = chapters[at]!; return { big: `Chapter ${no}`, line: page >= from + long ? `Pages ${from + 1} to ${from + long}, read` : page > from ? `${from + long - page} pages left of it` : `${long} pages, still ahead` }; };
</script>

<Stage no={31} name="The block of pages" count={chapters.length} {says}>
  {#snippet svg({ h, box, phone, at })}
    {@const side = phone ? 0 : (h - 28) * 0.66 + 16}{@const x = box.x + side}{@const w = box.w - side}{@const each = phone ? 4 : 2}{@const step = w / (pages / each)}{@const high = h - 28}
    {#each chapters as { from, long }, i (i)}
      {@const own = range(pages / each).filter((n) => n * each >= from && n * each < from + long)}{@const line = (n: number) => { const first = n === own[0]; return `M${x + n * step} ${first ? 0 : high * 0.06}h${step * 0.56}V${high}h${-step * 0.56}Z`; }}
      {@const read = own.filter((n) => n * each < page)}{@const rest = own.filter((n) => n * each >= page)}
      {#if read.length}<Cut art={book.art} d={read.map(line).join('')} {x} y={0} w={(page / pages) * w} h={high} at={i} n={i / 23} aside={at !== undefined && at !== i} />{/if}
      {#if rest.length}<path class="ahead comes" class:aside={at !== undefined && at !== i} d={rest.map(line).join('')} style:--n={i / 23} />{/if}
      <rect class="hit" data-at={i} x={x + (from / pages) * w} y="0" width={(long / pages) * w} height={high} />
    {/each}
  {/snippet}
  {#snippet children({ h, box, phone })}
    {@const side = phone ? 0 : (h - 28) * 0.66 + 16}{@const w = box.w - side}
    {#if !phone}<Pic art={book.art} x={box.x} y={0} w={side - 16} h={h - 28} at={chapterOf(page)} />{/if}
    <Words x={box.x + side + (page / pages) * w} y={h - 18} text="Page 168" n={0.6} />
    <Words x={box.x + box.w} y={h - 18} text="402" side="end" quiet n={1} />
  {/snippet}
</Stage>
