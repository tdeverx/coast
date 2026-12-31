<!-- 28. What you put on after it. The record runs out of focus into every other one, and each comes back into focus at its end. The more often, the wider. -->
<script lang="ts">
  import { Stage, album, albums, many, sum } from '../lib';
  const id = $props.id();
  const next = [['hit-me', 41], ['asleep', 33], ['folklore', 24], ['superache', 17], ['after-hours', 12], ['hurry-up', 8]].flatMap(([id, much]) => { const one = albums.find((a) => a.id.includes(String(id))) ?? albums.find(({ name }) => name.toLowerCase().includes(String(id).replace('-', ' '))); return one ? [{ ...one, much: Number(much) }] : []; }), all = sum(next.map(({ much }) => much));
  const says = (at?: number) => (at === undefined ? { big: 'You stay with Billie', line: `${Math.round(((next[0]!.much + next[1]!.much) / all) * 100)} in 100 times it is another one of hers` } : { big: next[at]!.name, line: `${next[at]!.by}, ${many(next[at]!.much, 'time')} right after this one` });
</script>

<Stage no={28} name="Where it takes you" count={next.length} tall {says}>
  {#snippet svg({ w, h, box, phone, at })}
    {@const side = phone ? box.w * 0.42 : h * 0.86}{@const top = (h - side) / 2}{@const wide = phone ? box.w * 0.34 : box.w * 0.3}{@const end = box.x + box.w}{@const from = box.x + side * 0.55}{@const to = end - wide * 0.5}{@const soft = phone ? 9 : 20}{@const gap = phone ? 4 : 6}{@const room = h - gap * (next.length - 1)}
    <defs>
      <filter id="{id}-soft" filterUnits="userSpaceOnUse" x="0" y={-soft * 3} width={w} height={h + soft * 6}><feGaussianBlur stdDeviation={soft} /></filter>
      <linearGradient id="{id}-out"><stop offset="0.45" stop-color="white" /><stop offset="1" stop-color="white" stop-opacity="0" /></linearGradient>
      <linearGradient id="{id}-in"><stop offset="0" stop-color="white" stop-opacity="0" /><stop offset="0.6" stop-color="white" /></linearGradient>
      <linearGradient id="{id}-on" gradientUnits="userSpaceOnUse" x1={from} x2={to}><stop offset="0.1" stop-color="white" stop-opacity="0" /><stop offset="0.75" stop-color="white" /></linearGradient>
      <linearGradient id="{id}-off" gradientUnits="userSpaceOnUse" x1={end - wide * 0.75} x2={end - wide * 0.2}><stop offset="0" stop-color="white" /><stop offset="1" stop-color="white" stop-opacity="0" /></linearGradient>
      <mask id="{id}-ends" maskUnits="userSpaceOnUse" x="0" y={-h} width={w} height={h * 3}><rect x="0" y={-h} width={w} height={h * 3} fill="url(#{id}-off)" /></mask>
      <mask id="{id}-first" maskUnits="userSpaceOnUse" x={box.x} y="0" width={side} height={h}><rect x={box.x} y={top} width={side} height={side} fill="url(#{id}-out)" /></mask>
      <mask id="{id}-over" maskUnits="userSpaceOnUse" x="0" y={-h} width={w} height={h * 3}><rect x="0" y={-h} width={w} height={h * 3} fill="url(#{id}-on)" /></mask>
      <clipPath id="{id}-side"><rect x={box.x} y={top} width={side + 20} height={side} rx="20" /></clipPath>
    </defs>
    {#each next as { id: key, art, much }, i (key)}
      {@const before = sum(next.slice(0, i).map((one) => one.much)) / all}{@const share = much / all}{@const a = top + side * (0.04 + before * 0.92)}{@const b = a + share * side * 0.92}{@const c = before * room + i * gap}{@const d = c + share * room}{@const m = (from + to) / 2}
      <g class="comes" class:aside={at !== undefined && at !== i} style:--n={0.15 + i / 12} data-at={i}>
        <clipPath id="{id}-{i}"><path d="M{from} {a}C{m} {a} {m} {c} {to} {c}H{end}V{d}H{to}C{m} {d} {m} {b} {from} {b}Z" /></clipPath>
        <g mask="url(#{id}-ends)"><g filter="url(#{id}-soft)"><g clip-path="url(#{id}-{i})">
          <image href={album.art} x={from} y={Math.min(a, c)} width={to - from} height={Math.max(b, d) - Math.min(a, c)} preserveAspectRatio="none" />
          <g mask="url(#{id}-over)"><image href={art} x={from} y={(c + d) / 2 - (end - from) / 2} width={end - from} height={end - from} preserveAspectRatio="xMidYMid slice" /></g>
        </g></g></g>
        <mask id="{id}-last-{i}" maskUnits="userSpaceOnUse" x={end - wide} y={c} width={wide} height={d - c}><rect x={end - wide} y={c} width={wide} height={d - c} rx="12" fill="url(#{id}-in)" /></mask>
        <g mask="url(#{id}-last-{i})"><image href={art} x={end - wide} y={c} width={wide} height={d - c} preserveAspectRatio="xMidYMid slice" /></g>
      </g>
    {/each}
    <g class="comes" clip-path="url(#{id}-side)"><g mask="url(#{id}-first)"><image href={album.art} x={box.x} y={top} width={side} height={side} preserveAspectRatio="xMidYMid slice" /></g></g>
  {/snippet}
</Stage>
