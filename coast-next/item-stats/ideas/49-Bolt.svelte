<!-- 49. Your stars over the whole run, as one bolt of lightning through the covers. -->
<script lang="ts">
  import { Cut, Stage, Words, issues, polygon, type Point } from '../lib';
  const stars = [2.5, 3.5, 3, 5, 4, 4.5, 2, 3, 4.5, 3.5, 5, 4.5];
  const says = (at?: number) => (at === undefined ? { big: 'Best at 4 and 11', line: 'It dips once, at issue 7, where the second story begins' } : { big: `${stars[at]} of 5`, line: `Issue ${at + 1}, ${issues[at]!.arc}` });
</script>

<Stage no={49} name="How it struck you" count={12} tall low {says}>
  {#snippet svg({ h, box, phone, at })}
    {@const step = box.w / 12}{@const thick = phone ? 74 : 130}{@const y = (n: number) => thick / 2 + (1 - (stars[Math.max(0, Math.min(11, n))]! - 2) / 3) * (h - thick - 28)}
    {#each issues as { art }, i (i)}
      {@const x = box.x + i * step}{@const kick = step * 0.16}{@const a = (y(i - 1) + y(i)) / 2}{@const b = (y(i) + y(i + 1)) / 2}{@const mid = y(i)}{@const left = i === 0 ? mid : a}{@const right = i === 11 ? mid : b}
      {@const d = polygon([[x, left - (i ? thick * 0.3 : 0)], [x + step * 0.5 - kick, mid - thick / 2], [x + step, right - (i < 11 ? thick * 0.3 : 0)], [x + step, right + (i < 11 ? thick * 0.3 : 0)], [x + step * 0.5 + kick, mid + thick / 2], [x, left + (i ? thick * 0.3 : 0)]] as Point[])}
      <Cut {art} {d} x={x - 1} y={Math.min(mid - thick / 2, left - thick / 2, right - thick / 2)} w={step + 2} h={thick + Math.max(left, right, mid) - Math.min(left, right, mid)} at={i} n={i / 12} aside={at !== undefined && at !== i} fit="xMidYMin slice" />
    {/each}
  {/snippet}
  {#snippet children({ h, box })}{@const step = box.w / 12}{#each issues as { number }, i (i)}<Words x={box.x + (i + 0.5) * step} y={h - 18} text={String(number)} quiet={stars[i] !== 5} n={i / 12} />{/each}{/snippet}
</Stage>
