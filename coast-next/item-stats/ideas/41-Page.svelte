<!-- 41. Your evenings with it as a page of a comic: a panel for every issue, as wide as the time you gave it. -->
<script lang="ts">
  import { Cut, Stage, eased, issues, sum, type Point } from '../lib';
  const much = [14, 11, 19, 9, 12, 24, 16, 13, 10, 22, 17, 31], whole = sum(much);
  const says = (at?: number) => (at === undefined ? { big: long(whole), line: 'Issue 12 held you longest, twice as long as most of the others' } : { big: `${much[at]} minutes`, line: `Issue ${at + 1}, ${issues[at]!.arc}` });
  const long = (all: number) => `${Math.floor(all / 60)}h ${all % 60}m`;
</script>

<Stage no={41} name="Your page" count={12} tall {says} needs="Coast notes when you were on a page. How long you stayed there has to be worked out from that">
  {#snippet svg({ h, box, phone, at })}
    {@const per = phone ? 3 : 4}{@const lines = 12 / per}{@const gap = phone ? 6 : 12}{@const high = (h - gap * (lines - 1)) / lines}
    {#each issues as { art }, i (i)}
      {@const line = Math.floor(i / per)}{@const row = much.slice(line * per, (line + 1) * per)}{@const n = i % per}{@const room = box.w - gap * (per - 1)}
      {@const x = box.x + (sum(row.slice(0, n)) / sum(row)) * room + n * gap}{@const w = (row[n]! / sum(row)) * room}{@const y = line * (high + gap)}
      {@const lean = (edge: number) => (edge === 0 || edge === per ? 0 : ((edge + line) % 2 ? 1 : -1) * (phone ? 9 : 26))}{@const a = lean(n)}{@const b = lean(n + 1)}
      {@const d = eased([[x + a, y], [x + w + b, y], [x + w - b, y + high], [x - a, y + high]] as Point[], phone ? 8 : 14)}
      <Cut {art} {d} x={x - Math.abs(a)} {y} w={w + Math.abs(a) + Math.abs(b)} h={high} at={i} n={i / 12} aside={at !== undefined && at !== i} fit="xMidYMin slice" />
    {/each}
  {/snippet}
</Stage>
