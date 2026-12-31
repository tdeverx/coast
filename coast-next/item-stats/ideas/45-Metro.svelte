<!-- 45. Every series that crosses it, as lines on a map. Where they meet, one story goes on in the other. -->
<script lang="ts">
  import { Pic, Stage, Words, issues, type Point } from '../lib';
  /** Places on the map: along the run, and how far above or under it. */
  const lines: { name: string; stops: Point[]; dots: number[] }[] = [{ name: 'New Avengers', stops: [[0, -1], [2, -1], [3, -0.16], [5, -0.16], [6, -1], [11, -1]], dots: [0, 1, 2, 6, 7, 8, 9, 10, 11] }, { name: 'Runaways', stops: [[1, 1], [6, 1], [7, 0.16], [8, 0.16], [9, 1], [11, 1]], dots: [1, 2, 3, 4, 5, 6, 9, 10, 11] }], on = 3;
  const says = (at?: number) => (at === undefined ? { big: '2 stories cross it', line: 'New Avengers meets it from issue 4 to 6, Runaways in 8 and 9' } : { big: `Issue ${at + 1}`, line: at >= 3 && at <= 5 ? 'Goes on in New Avengers' : at === 7 || at === 8 ? 'Goes on in Runaways' : issues[at]!.arc });
  const turned = (all: Point[], r: number) => all.map(([x, y], i) => { if (!i || i === all.length - 1) return `${i ? 'L' : 'M'}${x} ${y}`; const [px, py] = all[i - 1]!, [nx, ny] = all[i + 1]!, a = Math.hypot(px - x, py - y), b = Math.hypot(nx - x, ny - y), p = Math.min(r / a, 0.5), n = Math.min(r / b, 0.5); return `L${x + (px - x) * p} ${y + (py - y) * p}Q${x} ${y} ${x + (nx - x) * n} ${y + (ny - y) * n}`; }).join('');
</script>

<Stage no={45} name="Where it crosses over" count={12} tall {says} needs="Metron knows which stories cross. Coast doesn’t ask it yet">
  {#snippet svg({ w, h, box, phone })}
    {@const place = ([along, off]: Point): Point => (phone ? [w * 0.42 + off * w * 0.3, 30 + (along / 11) * (h - 60)] : [box.x + 44 + (along / 11) * (box.w - 88), h / 2 + off * h * 0.36])}
    {#each lines as { name, stops, dots }, i (name)}<g class="comes" style:--n={0.3 + i / 5}><path class="track off" d={turned(stops.map(place), 36)} />{#each dots as n (n)}{@const [x, y] = place([n, i ? 1 : -1])}<circle class="stop" cx={x} cy={y} r={phone ? 5 : 9} />{/each}</g>{/each}
    <path class="track off" d={turned([place([0, 0]), place([11, 0])], 0)} /><path class="track comes" d={turned([place([0, 0]), place([on, 0])], 0)} />
  {/snippet}
  {#snippet children({ w, h, box, phone, at })}
    {@const place = ([along, off]: Point): Point => (phone ? [w * 0.42 + off * w * 0.3, 30 + (along / 11) * (h - 60)] : [box.x + 44 + (along / 11) * (box.w - 88), h / 2 + off * h * 0.36])}{@const size = phone ? 38 : 88}
    {#each issues as { art }, i (i)}{@const [x, y] = place([i, 0])}<Pic {art} x={x - size / 2} y={y - size / 2} w={size} h={size} corner={999} at={i} n={i / 12} shade={i > on ? 0.6 : 0} aside={at !== undefined && at !== i} z={2} focus="50% 20%" />{/each}
    {#each lines as { name }, i (name)}{@const y = place([i ? 11 : 0, i ? 1 : -1])[1]}<Words x={phone ? (i ? box.x + box.w : box.x) : i ? box.x + box.w : box.x} y={phone ? (i ? y + 12 : y - 26) : y + 22} text={name} side={i ? 'end' : 'start'} n={0.6} />{/each}
  {/snippet}
</Stage>

<style>
  .track { fill: none; stroke: var(--ink); stroke-width: var(--space-nest); stroke-linecap: round; stroke-linejoin: round; }
  .off { opacity: var(--opacity-shimmer); }
  .stop { fill: var(--canvas); stroke: var(--ink); stroke-width: var(--size-thread); }
</style>
