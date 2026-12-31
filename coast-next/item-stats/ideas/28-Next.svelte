<!-- 28. What you put on after it. Every band has a clear shape, and in it the record goes out of focus into the other one, which comes back into focus at its end. The more often, the wider. -->
<script lang="ts">
  import { Pic, Stage, album, albums, many, sum } from '../lib';
  const id = $props.id();
  const next = [['hit-me', 41], ['asleep', 33], ['folklore', 24], ['superache', 17], ['after-hours', 12], ['hurry-up', 8]].flatMap(([id, much]) => { const one = albums.find((a) => a.id.includes(String(id))) ?? albums.find(({ name }) => name.toLowerCase().includes(String(id).replace('-', ' '))); return one ? [{ ...one, much: Number(much) }] : []; }), all = sum(next.map(({ much }) => much));
  const says = (at?: number) => (at === undefined ? { big: 'You stay with Billie', line: `${Math.round(((next[0]!.much + next[1]!.much) / all) * 100)} in 100 times it is another one of hers` } : { big: next[at]!.name, line: `${next[at]!.by}, ${many(next[at]!.much, 'time')} right after this one` });
</script>

<Stage no={28} name="Where it takes you" count={next.length} tall {says}>
  {#snippet svg({ w, h, box, phone, at })}
    {@const side = phone ? box.w * 0.36 : h * 0.7}{@const top = (h - side) / 2}{@const wide = phone ? box.w * 0.3 : box.w * 0.24}{@const end = box.x + box.w}{@const from = box.x + side - 24}{@const to = end - wide}{@const soft = phone ? 14 : 32}{@const gap = phone ? 8 : 14}{@const room = h - gap * (next.length - 1)}{@const m = (from + to) / 2}
    <defs>
      <filter id="{id}-soft" filterUnits="userSpaceOnUse" x="0" y={-h} width={w} height={h * 3}><feGaussianBlur stdDeviation={soft} /></filter>
      <linearGradient id="{id}-on" gradientUnits="userSpaceOnUse" x1={from} x2={to}><stop offset="0.15" stop-color="white" stop-opacity="0" /><stop offset="0.8" stop-color="white" /></linearGradient>
      <mask id="{id}-over" maskUnits="userSpaceOnUse" x="0" y={-h} width={w} height={h * 3}><rect x="0" y={-h} width={w} height={h * 3} fill="url(#{id}-on)" /></mask>
      <linearGradient id="{id}-in" gradientUnits="userSpaceOnUse" x1={to - wide * 0.1} x2={to + wide * 0.4}><stop offset="0" stop-color="white" stop-opacity="0" /><stop offset="1" stop-color="white" /></linearGradient>
      <mask id="{id}-clear" maskUnits="userSpaceOnUse" x="0" y={-h} width={w} height={h * 3}><rect x="0" y={-h} width={w} height={h * 3} fill="url(#{id}-in)" /></mask>
    </defs>
    {#each next as { id: key, art, much }, i (key)}
      {@const before = sum(next.slice(0, i).map((one) => one.much)) / all}{@const share = much / all}{@const a = top + 20 + before * (side - 40)}{@const b = a + share * (side - 40)}{@const c = before * room + i * gap}{@const d = c + share * room}{@const r = Math.min(20, (d - c) / 2)}{@const seen = Math.max(wide * 1.2, d - c)}
      <g class="comes" class:aside={at !== undefined && at !== i} style:--n={0.15 + i / 12} data-at={i}>
        <clipPath id="{id}-{i}"><path d="M{from} {a}C{m} {a} {m} {c} {to} {c}H{end - r}a{r} {r} 0 0 1 {r} {r}V{d - r}a{r} {r} 0 0 1 {-r} {r}H{to}C{m} {d} {m} {b} {from} {b}Z" /></clipPath>
        <g clip-path="url(#{id}-{i})">
          <g filter="url(#{id}-soft)">
            <image href={album.art} x={from - 2 * soft} y={Math.min(a, c) - 2 * soft} width={to - from + 4 * soft} height={Math.max(b, d) - Math.min(a, c) + 4 * soft} preserveAspectRatio="none" />
            <g mask="url(#{id}-over)"><image href={art} x={from} y={Math.min(a, c) - 2 * soft} width={end - from + 2 * soft} height={Math.max(b, d) - Math.min(a, c) + 4 * soft} preserveAspectRatio="none" /></g>
          </g>
          <g mask="url(#{id}-clear)"><image href={art} x={end - seen} y={(c + d) / 2 - seen * 0.45} width={seen} height={seen} preserveAspectRatio="xMidYMid slice" /></g>
        </g>
      </g>
    {/each}
  {/snippet}
  {#snippet children({ h, box, phone })}{@const side = phone ? box.w * 0.36 : h * 0.7}<Pic art={album.art} x={box.x} y={(h - side) / 2} w={side} h={side} z={2} />{/snippet}
</Stage>
