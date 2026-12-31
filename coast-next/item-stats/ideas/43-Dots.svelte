<!-- 43. What you read is printed. What is ahead is still only dots, and the one you are in is on its way from one to the other. -->
<script lang="ts">
  import { Cut, Stage, circle, dots, issues, range, round } from '../lib';
  const all = [2, 3, 4, 5, 6], on = 1, far = 9 / 22, cols = 18, rows = 27;
  const says = (at?: number) => (at === undefined ? { big: 'Page 9 of 22', line: 'Issue 4. The dots are what you have not seen yet' } : { big: `Issue ${all[at]! + 1}`, line: at < on ? 'Read' : at === on ? '13 pages left' : `${22} pages, still ahead of you` });
</script>

<Stage no={43} name="Still being printed" count={all.length} low="half" {says}>
  {#snippet svg({ w, h, box, phone, at })}
    {@const show = phone ? [1, 2, 3] : [0, 1, 2, 3, 4]}{@const gap = phone ? 8 : 24}{@const cw = Math.min((box.w - gap * (show.length - 1)) / show.length, (h * 2) / 3)}{@const ch = cw * 1.5}{@const x0 = w / 2 - (cw * show.length + gap * (show.length - 1)) / 2}{@const y = (h - ch) / 2}{@const step = cw / cols}
    {#each show as i, k (i)}
      {@const x = x0 + k * (cw + gap)}{@const part = i < on ? 1 : i === on ? far : 0}{@const colours = dots.issues[i - 1]}
      <g class="comes" class:aside={at !== undefined && at !== i} style:--n={k / 5} data-at={i}>
        {#if part}<Cut art={issues[all[i]!]!.art} d={part === 1 ? round(x, y, cw, ch, 12) : `M${x} ${y + ch * part}V${y + 12}a12 12 0 0 1 12 -12h${cw - 24}a12 12 0 0 1 12 12v${ch * part - 12}Z`} {x} {y} w={cw} h={ch} />{/if}
        {#if part < 1 && colours}{#each range(cols * rows) as n (n)}{@const row = Math.floor(n / cols)}{@const away = (row + 0.5) / rows - part}{#if away > 0}<path fill={colours[n]} d={circle(x + ((n % cols) + 0.5) * step, y + (row + 0.5) * step, step * (0.5 - 0.2 * Math.min(1, away * 1.4)))} />{/if}{/each}{/if}
        <rect class="hit" {x} {y} width={cw} height={ch} />
      </g>
    {/each}
  {/snippet}
</Stage>
