<!-- 24. A year with it: the sun over a year, January on the left and December on the right, with a ray for every week, as long as you listened. -->
<script lang="ts">
  import { Cut, Stage, Words, album, dice, many, polar, range, sector } from '../lib';
  const any = dice(12), months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], weeks = range(52).map((i) => Math.max(0, Math.round((Math.exp(-(((i - 27) / 7) ** 2)) * 46 + Math.exp(-(((i - 45) / 3) ** 2)) * 24 + 5) * (0.45 + any() * 0.8) - (any() > 0.8 ? 6 : 0))));
  const says = (at?: number) => (at === undefined ? { big: 'A summer record', line: 'Half of all plays between June and August, and once more in November' } : { big: many(weeks[at]!, 'play'), line: `The ${['first', 'second', 'third', 'fourth', 'last'][Math.floor((at % 4.334))]} week of ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][Math.min(11, Math.floor(at / 4.334))]}` });
</script>

<Stage no={24} name="Its season" count={52} tall low="half" {says}>
  {#snippet svg({ w, h, box, at })}
    {@const r = Math.min(box.w / 2, h - 32)}{@const x = w / 2}{@const y = h - 24}{@const top = Math.max(...weeks)}
    <Cut art={album.art} d={sector(x, y, 0, r * 0.4, -0.25, 0.25)} x={x - r * 0.4} y={y - r * 0.4} w={r * 0.8} h={r * 0.8} />
    {#each weeks as much, i (i)}<g><Cut art={album.art} d={sector(x, y, r * 0.43, r * (0.45 + 0.55 * (much / top)), -0.25 + (i + 0.12) / 104, -0.25 + (i + 0.88) / 104)} x={x - r} y={y - r} w={2 * r} h={2 * r} at={i} n={i / 52} aside={at !== undefined && at !== i} /><path class="hit" data-at={i} d={sector(x, y, r * 0.43, r, -0.25 + i / 104, -0.25 + (i + 1) / 104)} /></g>{/each}
  {/snippet}
  {#snippet children({ w, h, box, phone })}{@const r = Math.min(box.w / 2, h - 32)}{@const top = Math.max(...weeks)}{#each months as month, i (month)}{@const near = Math.max(...weeks.slice(Math.floor(i * 4.334), Math.floor((i + 1) * 4.334) + 1))}{@const p = polar(w / 2, h - 24, r * (0.45 + 0.55 * (near / top)) + 16, -0.25 + (i + 0.5) / 24)}{#if !phone || i % 2}<Words x={p[0]} y={p[1] - 8} text={month} quiet n={0.9} />{/if}{/each}{/snippet}
</Stage>
