<!-- 36. Everything you read this year, on one pile, each as thick as it is. The one of this page lies where you began it. -->
<script lang="ts">
  import { Pic, Stage, book, books, page, sum } from '../lib';
  const ids = ['howl', 'gideon', 'martian', 'circe', 'magicians', 'achilles', 'northern-lights', 'subtle-knife', 'interview', 'hobbit'], all = ids.map((id) => books.find((one) => one.id === id)!), mine = all.findIndex(({ id }) => id === book.id), read = sum(all.map((one) => (one.id === book.id ? page : one.pages)));
  const says = (at?: number) => (at === undefined ? { big: '10 books high', line: `${read.toLocaleString('en')} pages this year, 168 of them in this one` } : { big: `${all[at]!.pages} pages`, line: `${all[at]!.name}, ${all[at]!.by}` });
</script>

<Stage no={36} name="On the pile" count={all.length} tall {says}>
  {#snippet children({ w, h, box, phone, at })}
    {@const thick = sum(all.map(({ pages }) => pages))}{@const gap = 3}{@const room = h - gap * (all.length - 1)}{@const wide = Math.min(box.w * (phone ? 0.86 : 0.62), 860)}
    {#each all as { id, name, by, art, pages }, i (id)}
      {@const y = h - sum(all.slice(0, i + 1).map((one) => one.pages)) / thick * room - i * gap}{@const high = (pages / thick) * room}{@const dx = [0.02, -0.05, 0.04, -0.02, 0.06, -0.04, 0.01, -0.06, 0.03, -0.01][i]! * wide}{@const own = wide * [1, 0.86, 0.98, 0.9, 1, 0.92, 0.95, 0.88, 0.9, 0.84][i]!}{@const x = w / 2 - own / 2 + dx}
      <Pic {art} {x} {y} w={own} h={high} at={i} n={(all.length - i) / 12} corner={8} shade={at === i ? 0.3 : i === mine ? 0.45 : 0.55} aside={at !== undefined && at !== i} />
      <span class="name comes" class:aside={at !== undefined && at !== i} data-at={i} style:--n={(all.length - i) / 12} style:left="{x + 20}px" style:top="{y}px" style:width="{own - 40}px" style:height="{high}px" style:font-size="{Math.min(high * 0.46, phone ? 17 : 30)}px"><b>{name}</b>{#if !phone}<i>{by}</i>{/if}</span>
    {/each}
  {/snippet}
</Stage>

<style>
  .name { position: absolute; display: flex; align-items: center; justify-content: space-between; gap: var(--space-gap); font: var(--text-title); letter-spacing: var(--tracking-tight); white-space: nowrap; }
  b { font-weight: inherit; overflow: hidden; text-overflow: ellipsis; }
  i { font-style: normal; opacity: var(--opacity-rest); }
</style>
