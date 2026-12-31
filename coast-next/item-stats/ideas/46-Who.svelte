<!-- 46. Who turns up when: a line for each of them, and the cover shines through wherever they are in it. -->
<script lang="ts">
  import { Cut, Stage, Words, issues, many, range, round } from '../lib';
  const all = [{ name: 'Wiccan', in: 'xxxxxxxxxxxx' }, { name: 'Hulkling', in: 'xxxxxxxxxxxx' }, { name: 'Patriot', in: 'xxxxxxxx.xxx' }, { name: 'Kate Bishop', in: 'xx.xxxxx.xxx' }, { name: 'Stature', in: '.xxxxx.xx.xx' }, { name: 'Iron Lad', in: 'xxxxxx......' }, { name: 'Speed', in: '.........xxx' }];
  const says = (at?: number) => (at === undefined ? { big: 'Wiccan and Hulkling', line: 'The only two in every issue. Iron Lad leaves after 6, Speed comes in at 10' } : { big: all[at]!.name, line: `In ${many([...all[at]!.in].filter((one) => one === 'x').length, 'issue')} of 12` });
</script>

<Stage no={46} name="Who turns up" count={all.length} tall {says}>
  {#snippet svg({ h, box, phone, at })}
    {@const x = box.x + (phone ? 0 : 200)}{@const w = box.w - (phone ? 0 : 200)}{@const step = w / 12}{@const high = h / all.length}{@const top = phone ? 20 : 4}
    {#each all as one, r (one.name)}<path class="quiet comes" style:--n={r / 7} d={range(12).filter((i) => one.in[i] !== 'x').map((i) => round(x + i * step + (phone ? 1.5 : 4), r * high + top, step - (phone ? 3 : 8), high - top - 4, phone ? 5 : 12)).join('')} data-at={r} />{/each}
    {#each all as one, r (one.name)}{#each issues as { art }, i (i)}{#if one.in[i] === 'x'}<Cut {art} d={round(x + i * step + (phone ? 1.5 : 4), r * high + top, step - (phone ? 3 : 8), high - top - 4, phone ? 5 : 12)} x={x + i * step} y={0} w={step} {h} at={r} n={(i + r) / 19} aside={at !== undefined && at !== r} />{/if}{/each}{/each}
  {/snippet}
  {#snippet children({ h, box, phone })}{@const high = h / all.length}{#each all as { name }, r (name)}<Words x={box.x} y={phone ? r * high + 2 : (r + 0.5) * high - 12} text={name} role={phone ? 'small' : 'title'} side="start" at={r} n={r / 7} />{/each}{/snippet}
</Stage>
