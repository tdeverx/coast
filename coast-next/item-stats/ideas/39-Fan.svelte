<!-- 39. The hours you read it in, as pages of an open book: the longer the page, the more of it you read then. -->
<script lang="ts">
  import { Cut, Stage, Words, book, clock, many, polar, range, sector } from '../lib';
  const much = [9, 2, 0, 0, 0, 0, 1, 7, 12, 3, 0, 0, 4, 6, 1, 0, 2, 5, 3, 2, 8, 21, 46, 36], from = 12, says = (at?: number) => (at === undefined ? { big: 'After ten at night', line: '82 of 168 pages between ten and midnight' } : { big: much[at] ? many(much[at]!, 'page') : 'Never', line: `Between ${clock(at)} and ${clock(at + 1)}` });
</script>

<Stage no={39} name="Your reading hours" count={24} tall low="half" {says}>
  {#snippet svg({ w, h, box, at })}
    {@const r = Math.min(box.w / 2, h - 32)}{@const y = h - 24}
    {#each range(24) as i (i)}{@const hour = (i + from) % 24}{@const a = -0.25 + (i + 0.06) / 48}{@const b = -0.25 + (i + 0.94) / 48}{@const out = r * (0.2 + 0.8 * Math.sqrt(much[hour]! / 46))}
      <path class="quiet comes" d={sector(w / 2, y, r * 0.16, r, a, b)} style:--n={i / 24} />
      {#if much[hour]}<Cut art={book.art} d={sector(w / 2, y, r * 0.16, out, a, b)} x={w / 2 - r} y={y - r} w={2 * r} h={r} at={hour} n={i / 24} aside={at !== undefined && at !== hour} />{/if}
      <path class="hit" data-at={hour} d={sector(w / 2, y, r * 0.16, r, -0.25 + i / 48, -0.25 + (i + 1) / 48)} />
    {/each}
  {/snippet}
  {#snippet children({ w, h, box })}{@const r = Math.min(box.w / 2, h - 32)}{#each [12, 18, 24, 30, 36] as hour, i (hour)}{@const p = i === 0 || i === 4 ? [w / 2 + (i ? 1 : -1) * r * 0.58, h - 12] : polar(w / 2, h - 24, r + 18, -0.25 + (hour - 12) / 48)}<Words x={p[0]!} y={p[1]! - 8} text={clock(hour)} quiet n={0.8} />{/each}{/snippet}
</Stage>
