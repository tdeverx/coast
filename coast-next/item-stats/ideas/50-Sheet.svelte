<!-- 50. Every page of the run on one sheet, lit up to the one you are on. -->
<script lang="ts">
  import { Cut, Stage, issues, range, round } from '../lib';
  const on = 3, page = 9, per = 22, done = on * per + page;
  const says = (at?: number) => (at === undefined ? { big: '75 of 264 pages', line: '3 issues and 9 pages. At your pace the rest takes 5 evenings' } : { big: at < on ? 'All 22 pages' : at === on ? '9 of 22 pages' : 'None yet', line: `Issue ${at + 1}, ${issues[at]!.arc}` });
</script>

<Stage no={50} name="Every page of it" count={12} tall {says}>
  {#snippet svg({ h, box, phone, at })}
    {@const cols = phone ? 18 : 33}{@const rows = Math.ceil((12 * per) / cols)}{@const sw = box.w / cols}{@const sh = h / rows}{@const gap = phone ? 3 : 6}
    {@const cell = (n: number) => round(box.x + (n % cols) * sw, Math.floor(n / cols) * sh, sw - gap, sh - gap, phone ? 3 : 6)}
    {#each issues as { art }, i (i)}
      {@const own = range(per).map((n) => i * per + n)}{@const read = own.filter((n) => n < done)}{@const rest = own.filter((n) => n >= done)}
      <g data-at={i}>
        {#each read as n (n)}<Cut {art} d={cell(n)} x={box.x + (n % cols) * sw} y={Math.floor(n / cols) * sh} w={sw} h={sh} n={n / 264} aside={at !== undefined && at !== i} />{/each}
        {#if rest.length}<path class="comes" class:quiet={at !== i} class:ahead={at === i} style:--n={0.3 + i / 18} d={rest.map(cell).join('')} />{/if}
        <path class="hit" d={own.map((n) => `M${box.x + (n % cols) * sw} ${Math.floor(n / cols) * sh}h${sw}v${sh}h${-sw}Z`).join('')} />
      </g>
    {/each}
  {/snippet}
</Stage>
