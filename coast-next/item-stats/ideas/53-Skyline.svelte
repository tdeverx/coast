<!-- 53. A city that you built by playing: a house for every evening, a lit row of windows for every quarter of an hour. -->
<script lang="ts">
  import { Cut, Stage, Words, dice, game, long, range, round } from '../lib';
  const quarters = [3, 5, 2, 4, 7, 3, 1, 4, 2, 6, 3, 2, 4, 2], days = ['3 Nov', '4 Nov', '9 Nov', '11 Nov', '15 Nov', '16 Nov', '21 Nov', '22 Nov', '29 Nov', '6 Dec', '7 Dec', '13 Dec', '20 Dec', '28 Dec'], wide = [3, 4, 3, 5, 4, 3, 3, 4, 3, 5, 4, 3, 4, 3], any = dice(3), out = quarters.map((n, i) => range(n * wide[i]!).map(() => any() > 0.86));
  const says = (at?: number) => (at === undefined ? { big: '14 evenings, 12 hours', line: 'The highest was 15 November, 1h 45m' } : { big: long(quarters[at]! * 15), line: `On ${days[at]}` });
</script>

<Stage no={53} name="The city you built" count={14} tall {says} needs="Steam only gives the total. Evenings are there when someone adds them by hand, or once Coast compares the totals every day">
  {#snippet svg({ h, box, phone, at })}
    {@const all = wide.reduce((a, b) => a + b, 0)}{@const gap = phone ? 5 : 14}{@const cell = (box.w - gap * 13) / all}{@const high = (h - 28) / 7.3}
    {#each quarters as n, i (i)}
      {@const x = box.x + wide.slice(0, i).reduce((a, b) => a + b, 0) * cell + i * gap}{@const w = wide[i]! * cell}{@const top = h - 28 - n * high}{@const pane = phone ? 1 : 3}
      <path class="quiet comes" d="M{x} {h - 28}V{top}h{w}V{h - 28}Z" style:--n={i / 14} data-at={i} />
      <Cut art={game.wide} d={range(n * wide[i]!).filter((k) => !out[i]![k]).map((k) => range(phone ? 2 : 3).map((s) => round(x + (k % wide[i]!) * cell + pane, top + Math.floor(k / wide[i]!) * high + (s * high) / (phone ? 2 : 3) + pane, cell - 2 * pane, high / (phone ? 2 : 3) - 2 * pane, 2)).join('')).join('')} x={box.x} y={0} w={box.w} h={h - 28} at={i} n={i / 14 + 0.2} aside={at !== undefined && at !== i} />
      <rect class="hit" data-at={i} {x} y={top} width={w} height={n * high} />
    {/each}
  {/snippet}
  {#snippet children({ h, box })}<Words x={box.x} y={h - 18} text="3 Nov" side="start" quiet /><Words x={box.x + box.w} y={h - 18} text="28 Dec" side="end" quiet n={0.9} />{/snippet}
</Stage>
