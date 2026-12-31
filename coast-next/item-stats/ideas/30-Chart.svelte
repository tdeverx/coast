<!-- 30. Your own chart: where the record stood in each month, among the ones you play. -->
<script lang="ts">
  import { Pic, Stage, Words, album, albums, range, smooth, type Point } from '../lib';
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], others = albums.filter(({ id, by }) => id !== album.id && by !== album.by).slice(0, 5), mine = [6, 5, 6, 4, 3, 1, 1, 1, 2, 4, 2, 2];
  /** Who had which of the places that were left. Each month two of them change places. */
  const swaps = [0, 2, 1, 3, 0, 2, 3, 1, 0, 2, 1, 3], orders = months.reduce<number[][]>((all, _, m) => { const now = [...(all[m - 1] ?? [0, 1, 2, 3, 4])], k = swaps[m]!; [now[k], now[k + 1]] = [now[k + 1]!, now[k]!]; return [...all, now]; }, []);
  const rest = months.map((_, m) => { const open = [1, 2, 3, 4, 5, 6].filter((n) => n !== mine[m]); return others.map((_, i) => open[orders[m]!.indexOf(i)]!); });
  const says = (at?: number) => (at === undefined ? { big: 'Number 1 all summer', line: 'It came in at 6 in January, and is second right now' } : { big: `Number ${mine[at]}`, line: `In ${months[at]}` });
</script>

<Stage no={30} name="Your chart" count={12} tall {says}>
  {#snippet svg({ h, box, phone })}
    {@const show = phone ? 6 : 12}{@const step = box.w / show}{@const high = (h - 28) / 6}{@const p = (m: number, n: number): Point => [box.x + (m + 0.5) * step, (n - 0.5) * high]}{@const from = 12 - show}
    {#each others as { id }, i (id)}<path class="thread off comes" d="M{smooth(range(show).map((m) => p(m, rest[m + from]![i]!)))}" />{/each}
    <path class="thread comes" style:--n="0.4" d="M{smooth(range(show).map((m) => p(m, mine[m + from]!)))}" />
  {/snippet}
  {#snippet children({ h, box, phone, at })}
    {@const show = phone ? 6 : 12}{@const from = 12 - show}{@const step = box.w / show}{@const high = (h - 28) / 6}{@const size = Math.min(step - 8, high - 8)}
    {#each range(show) as m (m)}
      {#each others as { id, art }, i (id)}{@const n = rest[m + from]![i]!}<Pic {art} x={box.x + (m + 0.5) * step - size * 0.36} y={(n - 0.5) * high - size * 0.36} w={size * 0.72} h={size * 0.72} n={m / 12} corner={12} aside at={m + from} />{/each}
      <Pic art={album.art} x={box.x + (m + 0.5) * step - size / 2} y={(mine[m + from]! - 0.5) * high - size / 2} w={size} h={size} n={0.3 + m / 12} corner={12} z={2} at={m + from} aside={at !== undefined && at !== m + from} />
      <Words x={box.x + (m + 0.5) * step} y={h - 18} text={months[m + from]!.slice(0, 3)} quiet n={m / 12} />
    {/each}
  {/snippet}
</Stage>
