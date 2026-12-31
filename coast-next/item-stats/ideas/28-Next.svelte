<!-- 28. What you put on after it, as streams that leave the record. The more often, the wider. -->
<script lang="ts">
  import { Cut, Pic, Stage, album, albums, many, sum } from '../lib';
  const next = [['hit-me', 41], ['asleep', 33], ['folklore', 24], ['superache', 17], ['after-hours', 12], ['hurry-up', 8]].flatMap(([id, much]) => { const one = albums.find((a) => a.id.includes(String(id))) ?? albums.find(({ name }) => name.toLowerCase().includes(String(id).replace('-', ' '))); return one ? [{ ...one, much: Number(much) }] : []; }), all = sum(next.map(({ much }) => much));
  const says = (at?: number) => (at === undefined ? { big: 'You stay with Billie', line: `${Math.round(((next[0]!.much + next[1]!.much) / all) * 100)} in 100 times it is another one of hers` } : { big: next[at]!.name, line: `${next[at]!.by}, ${many(next[at]!.much, 'time')} right after this one` });
</script>

<Stage no={28} name="Where it takes you" count={next.length} tall {says}>
  {#snippet svg({ h, box, phone, at })}
    {@const gap = phone ? 8 : 14}{@const room = h - gap * (next.length - 1)}{@const from = box.x + (phone ? box.w * 0.3 : h * 0.62)}{@const to = box.x + box.w - (phone ? 70 : 150)}{@const start = h * 0.19}{@const wide = h * 0.62}
    {#each next as { id, art, much }, i (id)}
      {@const before = sum(next.slice(0, i).map((one) => one.much)) / all}{@const share = much / all}{@const a = start + before * wide}{@const b = a + share * wide}{@const c = before * room + i * gap}{@const d = c + share * room}{@const m = (from + to) / 2}
      <Cut {art} d="M{from - 20} {a}C{m} {a} {m} {c} {to + 10} {c}V{d}C{m} {d} {m} {b} {from - 20} {b}Z" x={from - 20} y={Math.min(a, c)} w={to - from + 40} h={Math.max(b, d) - Math.min(a, c)} fit="none" at={i} n={i / 8} aside={at === undefined || at !== i} />
    {/each}
  {/snippet}
  {#snippet children({ h, box, phone, at })}
    {@const gap = phone ? 8 : 14}{@const room = h - gap * (next.length - 1)}{@const side = phone ? box.w * 0.3 : h * 0.62}{@const w = phone ? 70 : 150}
    <Pic art={album.art} x={box.x} y={phone ? h * 0.19 : h * 0.19} w={side} h={phone ? h * 0.62 : side} z={2} />
    {#each next as { id, art, much }, i (id)}{@const before = sum(next.slice(0, i).map((one) => one.much)) / all}<Pic {art} x={box.x + box.w - w} y={before * room + i * gap} {w} h={(much / all) * room} at={i} n={0.4 + i / 10} corner={12} aside={at !== undefined && at !== i} />{/each}
  {/snippet}
</Stage>
