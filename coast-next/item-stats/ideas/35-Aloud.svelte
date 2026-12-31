<!-- 35. The book as one long line that you followed with your eyes, then with your ears: lines of text where you read, sound where you listened. -->
<script lang="ts">
  import { Cut, Stage, book, dice, page, pages, range, round } from '../lib';
  const parts = [{ from: 0, to: 52, heard: false }, { from: 52, to: 91, heard: true }, { from: 91, to: 124, heard: false }, { from: 124, to: 151, heard: true }, { from: 151, to: 168, heard: false }], any = dice(8), loud = range(pages).map(() => any());
  const says = (at?: number) => { if (at === undefined || !parts[at]) return { big: '4 in 10 by ear', line: '66 pages heard, 102 read. Mostly heard on the way to work' }; const { from, to, heard } = parts[at]!; return { big: heard ? `Heard for ${Math.round((to - from) * 1.9)} minutes` : `${to - from} pages read`, line: `Page ${from + 1} to ${to}` }; };
</script>

<Stage no={35} name="Eyes and ears" count={parts.length} {says} needs="Coast knows where you are in the audiobook, not yet which parts you listened to">
  {#snippet svg({ h, box, phone, at })}
    {@const lines = phone ? 10 : 8}{@const each = Math.ceil(pages / lines)}{@const step = box.w / each}{@const high = h / lines}
    {@const read = (n: number) => { const y = (Math.floor(n / each) + 0.5) * high, x = box.x + (n % each) * step; return round(x, y - high * 0.05, step + 0.5, high * 0.1, 0) + round(x, y - high * 0.29, step + 0.5, high * 0.1, 0) + round(x, y + high * 0.19, step + 0.5, high * 0.1, 0); }}
    {@const sound = (n: number) => { const y = (Math.floor(n / each) + 0.5) * high, x = box.x + (n % each) * step; const bars = phone ? 1 : 3; return range(bars).map((b) => { const up = high * (0.16 + 0.68 * loud[(n * 3 + b * 7) % pages]!); return round(x + (b / bars) * step + 1, y - up / 2, step / bars - (phone ? 2 : 4), up); }).join(''); }}
    <path class="ahead comes" style:--n="0.8" d={range(pages - page).map((n) => read(n + page)).join('')} />
    {#each parts as { from, to, heard }, i (i)}<Cut art={book.art} d={range(to - from).map((n) => (heard ? sound : read)(from + n)).join('')} x={box.x} y={0} w={box.w} h={(page / pages) * h * 1.1} at={i} n={i / 6} aside={at !== undefined && at !== i} /><path class="hit" data-at={i} d={range(to - from).map((n) => round(box.x + ((from + n) % each) * step, Math.floor((from + n) / each) * high, step + 0.5, high, 0)).join('')} />{/each}
  {/snippet}
</Stage>
