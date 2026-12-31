<!-- 33. The evenings that are left, as a moon that fills up. When it is full, you are done. -->
<script lang="ts">
  import { Segmented } from '../../../coastal';
  import { Cut, Stage, book, circle, many, page, pages, range } from '../lib';
  let pace = $state('20'); const left = $derived(Math.ceil((pages - page) / Number(pace)));
  const days = ['Thursday', 'Friday', 'Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday'], when = (n: number) => (n === 0 ? 'Tonight' : n < 7 ? days[n % 7]! : `${days[n % 7]} in ${n < 14 ? 'a week' : 'two weeks'}`);
  const says = (at?: number) => (at === undefined || at >= left ? { big: many(left, 'evening'), line: `Then you are done, on a ${days[(left - 1) % 7]}` } : { big: `Page ${Math.min(pages, page + (at + 1) * Number(pace))}`, line: when(at) });
  /** The lit part of a moon, from a thin edge on the right to all of it. */
  const lit = (x: number, y: number, r: number, much: number) => (much >= 1 ? circle(x, y, r) : `M${x} ${y - r}A${r} ${r} 0 0 1 ${x} ${y + r}A${Math.abs(1 - 2 * much) * r} ${r} 0 0 ${much < 0.5 ? 0 : 1} ${x} ${y - r}Z`);
</script>

{#snippet foot()}<Segmented label="Pages an evening" options={['20', '30', '45'].map((value) => ({ value, label: `${value} pages` }))} bind:value={pace} />{/snippet}
<Stage no={33} name="Evenings left" count={left} {says} {foot}>
  {#snippet svg({ w, h, box, phone, at })}
    {@const lines = phone ? (left > 9 ? 4 : left > 6 ? 3 : 2) : left > 7 ? 2 : 1}{@const cols = Math.ceil(left / lines)}{@const step = Math.min(box.w / cols, h / lines)}{@const across = phone ? box.w / cols : Math.min(box.w / cols, step * 1.3)}{@const r = step / 2 - (phone ? 6 : 14)}
    {#each range(left) as i (`${pace}-${i}`)}
      {@const line = Math.floor(i / cols)}{@const many = Math.min(cols, left - line * cols)}{@const x = w / 2 + ((i % cols) - (many - 1) / 2) * across}{@const y = h / 2 + (line - (lines - 1) / 2) * step}
      <path class="quiet comes" d={circle(x, y, r)} data-at={i} style:--n={i / left} /><Cut art={book.art} d={lit(x, y, r, (i + 1) / left)} x={x - r} y={y - r} w={2 * r} h={2 * r} at={i} n={i / left} aside={at !== undefined && at !== i} />
    {/each}
  {/snippet}
</Stage>
