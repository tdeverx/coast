<!-- 34. The chapters as a row of houses: as wide as they are long, as high as the time you took for a page of them. -->
<script lang="ts">
  import { Cut, Stage, Words, book, chapters, many, page, pages, round } from '../lib';
  const slow = [1.6, 1.9, 1.5, 2.2, 1.7, 1.4, 1.3, 3.1, 2.4, 1.8, 2], usual = 1.8;
  const says = (at?: number) => { if (at === undefined) return { big: 'Chapter 8 took longest', line: '3 minutes a page, almost twice as long as the others' }; const one = chapters[at]!; return at > 10 ? { big: `About ${Math.round(one.long * usual)} minutes`, line: `Chapter ${one.no}, ${many(one.long, 'page')} still ahead` } : { big: `${Math.round(one.long * slow[at]!)} minutes`, line: `Chapter ${one.no}, ${many(one.long, 'page')}` }; };
</script>

<Stage no={34} name="Where you slowed down" count={chapters.length} {says} needs="Coast notes when you were on a page. How long you stayed there has to be worked out from that">
  {#snippet svg({ h, box, phone, at })}
    {@const high = h - 28}{@const gap = phone ? 2 : 6}{@const top = Math.max(...slow)}
    {#each chapters as { from, long }, i (i)}
      {@const x = box.x + (from / pages) * box.w}{@const w = (long / pages) * box.w - gap}{@const up = ((slow[i] ?? usual) / top) * high}{@const shape = round(x, high - up, w, up, phone ? 4 : 12)}
      <path class="quiet comes" class:aside={at !== undefined && at !== i} d={shape} data-at={i} style:--n={i / 23} />
      {#if from < page}<Cut art={book.art} d={from + long > page ? `M${x} ${high - up}h${((page - from) / long) * w}v${up}h${(-(page - from) / long) * w}Z` : shape} x={box.x} y={0} w={(page / pages) * box.w * 1.05} h={high} at={i} n={i / 23} aside={at !== undefined && at !== i} />{/if}
      <rect class="hit" data-at={i} {x} y="0" width={w + gap} height={high} />
    {/each}
  {/snippet}
  {#snippet children({ h, box, phone })}{#each chapters as { from, long, no }, i (no)}{#if !phone || i % 5 === 0 || no === 11}<Words x={box.x + ((from + long / 2) / pages) * box.w} y={h - 18} text={String(no)} quiet={no !== 11} n={i / 23} />{/if}{/each}{/snippet}
</Stage>
