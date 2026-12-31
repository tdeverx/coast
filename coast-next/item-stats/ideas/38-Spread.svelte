<!-- 38. The book lying open: a line for every page, and in the margin everyone who said something, where they said it. What is said further on stays shut. -->
<script lang="ts">
  import { Cut, Stage, Who, book, dice, face, many, page, pages, range, round } from '../lib';
  const said = [{ who: 'Mira', at: 31, says: 'I missed Quentin so much' }, { who: 'Joss', at: 88, says: 'Julia’s part is the better book' }, { who: 'Ana', at: 122, says: 'Wait, what about the key' }, { who: 'Mira', at: 159, says: 'Read this one twice' }, { who: 'Joss', at: 236, says: '' }, { who: 'Mira', at: 318, says: '' }], any = dice(6), wide = range(pages).map((n) => ((n + 1) % 11 === 0 ? 0.35 + any() * 0.4 : 0.92 + any() * 0.08));
  const says = (at?: number) => (at === undefined ? { big: '4 notes so far', line: 'Two more wait for you on the pages ahead' } : said[at]!.at > page ? { big: 'Not yet', line: `${said[at]!.who} said something ${many(said[at]!.at - page, 'page')} from here` } : { big: said[at]!.says, line: `${said[at]!.who}, on page ${said[at]!.at}` });
</script>

<Stage no={38} name="Said along the way" count={said.length} tall {says} needs="Comments belong to the whole book today, not to a page">
  {#snippet svg({ h, box, phone, at })}
    {@const edge = phone ? 38 : 72}{@const mid = phone ? 14 : 48}{@const each = phone ? 4 : 2}{@const rows = Math.ceil(pages / each / 2)}{@const w = (box.w - 2 * edge - mid) / 2}{@const step = h / rows}
    {@const line = (n: number) => { const right = n >= rows; return round(box.x + edge + (right ? w + mid : 0), (n % rows) * step, w * wide[n]!, step * 0.46); }}
    <Cut art={book.art} d={range(Math.floor(page / each)).map(line).join('')} x={box.x + edge} y={0} {w} {h} aside={at !== undefined} />
    <path class="ahead comes" style:--n="0.6" d={range(pages / each - Math.floor(page / each)).map((n) => line(n + Math.floor(page / each))).join('')} />
    {#if at !== undefined && said[at]!.at <= page}{@const n = Math.floor(said[at]!.at / each)}<Cut art={book.art} d={range(5).map((k) => line(n - 2 + k)).join('')} x={box.x + edge} y={0} {w} {h} />{/if}
  {/snippet}
  {#snippet children({ h, box, phone, at })}{@const size = phone ? 32 : 52}{#each said as { who, at: on }, i (i)}{@const right = on > pages / 2}<Who who={face(who)} x={right ? box.x + box.w - size / 2 : box.x + size / 2} y={Math.min(h - size / 2, Math.max(size / 2, ((on % (pages / 2)) / (pages / 2)) * h))} {size} at={i} n={0.5 + i / 10} aside={on > page || (at !== undefined && at !== i)} />{/each}{/snippet}
</Stage>
