<!-- 54. Half a year with it, a pixel for every day. A day you played puts its pixel in the picture: a long one all of it, a short one a little. -->
<script lang="ts">
  import { Stage, dice, dots, long, range, round } from '../lib';
  const cols = 26, rows = 7, any = dice(40), much = range(cols * rows).map((i) => { const week = Math.floor(i / rows), day = i % rows, keen = Math.exp(-(((week - 19) / 5) ** 2)) + 0.35 * Math.exp(-(((week - 5) / 3) ** 2)); return any() < keen * (day > 3 ? 1.5 : 0.85) ? 0.3 + any() * 0.7 : 0; });
  const months = ['July', 'August', 'September', 'October', 'November', 'December'], played = much.filter(Boolean).length;
  const says = (at?: number) => (at === undefined ? { big: `${played} days of 182`, line: 'It began in August, and took off in November' } : { big: much[at] ? long(Math.round((much[at]! * 150) / 5) * 5) : 'Not that day', line: `In ${months[Math.min(5, Math.floor(at / 30.4))]}` });
</script>

<Stage no={54} name="A pixel a day" {says} needs="Steam only gives the total. Days are there when someone adds them by hand, or once Coast compares the totals every day">
  {#snippet svg({ h, box, phone, at })}
    {@const across = phone ? 13 : cols}{@const down = (cols * rows) / across}{@const sw = box.w / across}{@const sh = h / down}{@const gap = phone ? 3 : 6}
    {#each range(cols * rows) as i (i)}
      {@const week = Math.floor(i / rows)}{@const col = week % across}{@const row = (i % rows) + Math.floor(week / across) * rows}{@const n = (i % rows) * cols + week}{@const x = box.x + col * sw}{@const y = row * sh}{@const s = much[i]!}
      <g data-at={i} class="comes" class:aside={at !== undefined && at !== i} style:--n={week / 30}><path class="quiet" d={round(x, y, sw - gap, sh - gap, phone ? 4 : 8)} />{#if s}<path fill="color-mix(in srgb, {dots.game[n]} 70%, white)" d={round(x + ((sw - gap) * (1 - s)) / 2, y + ((sh - gap) * (1 - s)) / 2, (sw - gap) * s, (sh - gap) * s, (phone ? 4 : 8) * s)} />{/if}</g>
    {/each}
  {/snippet}
</Stage>
