<!-- 8. The sign over a cinema's door: a lit box with loose letters on rails, and lamps that run round it. Anyone can put their own words on it. -->
<script lang="ts">
  import { chance, part, type Drawn } from '../award';
  let { a, g, x, near, big }: Drawn = $props();
  const rows = $derived(a.sign.map((row) => row.toUpperCase())), many = $derived(rows.join('').length);
  /** The light behind it starts badly. */
  const light = $derived(g >= 1 ? 1 : g < 0.72 ? 0.16 : [0.16, 0.9, 0.3, 1, 0.2, 0.85, 1, 1][Math.floor(part(g, 0.72, 1) * 7.99)]!);
  const lamps = $derived(big ? 21 : 11), run = $derived(Math.floor((g < 1 ? g * 60 : near * (x + 1) * 9)) % 3);
</script>

<span class="glow" style:opacity={light * (big ? 0.55 : 0.4)}><img src={a.wide} alt="" /></span>
<span class="box" data-corner style:--light={light}>
  <span class="frame"><img data-cover="out" src={a.wide} alt="" /></span>
  {#each [0, 1] as side (side)}<span class="lamps" class:foot={side}>{#each { length: lamps }, i}<i style:opacity={(0.35 + ((i + (side ? 2 - run : run)) % 3 === 0 ? 0.65 : 0.15)) * (0.3 + light * 0.7)}></i>{/each}</span>{/each}
  <span class="panel">
    {#each rows as row, r (r)}{@const before = r ? rows[0]!.length : 0}<span class="rail"><span class="row" style:font-size="calc(var(--u) * {Math.min(27, 112 / row.length)})">{#each row as letter, i (i)}{@const from = ((before + i) / many) * 0.55}{@const t = part(g, from, from + 0.14)}<b style:transform="translateY(calc(var(--u) * {(1 - t) * -40 + chance(i + r * 9) * 0.8})) rotate({(chance(i * 3 + r) - 0.5) * 3.500 + (1 - t) * 20}deg)" style:opacity={t}>{letter === ' ' ? '\u00a0' : letter}</b>{/each}</span></span>{/each}
  </span>
</span>

<style>
  .box { --corner: calc(var(--u) * 5); --side: calc(var(--u) * 74); position: absolute; inset: 13% 0; overflow: hidden; background: var(--canvas); }
  .frame { position: absolute; inset: 0; }
  .frame img { filter: saturate(1.4) brightness(0.7) blur(calc(var(--u) * 3)); transform: scale(1.15); }
  .panel { position: absolute; inset: calc(var(--u) * 8) calc(var(--u) * 5); display: grid; grid-template-rows: 1fr 1fr; overflow: hidden; border-radius: calc(var(--u) * 1.5); background: radial-gradient(closest-side at 50% 45%, #fffdf3, #ffe9b8) , #000; background: radial-gradient(farthest-side at 50% 45%, color-mix(in srgb, #fffdf5 calc(var(--light) * 100%), #14120e), color-mix(in srgb, #f6dca4 calc(var(--light) * 100%), #0c0b09)); }
  .rail { position: relative; display: grid; place-items: end center; padding-bottom: calc(var(--u) * 3); }
  .rail::after { content: ''; position: absolute; inset: auto 0 calc(var(--u) * 2.2); height: max(1px, calc(var(--u) * 0.7)); background: rgb(90 60 20 / 0.45); }
  .row { display: flex; gap: 0.04em; line-height: 0.86; }
  b { font-family: var(--font); font-weight: 900; letter-spacing: -0.02em; color: #14110d; }
  .lamps { position: absolute; inset: calc(var(--u) * 2.500) calc(var(--u) * 6) auto; display: flex; justify-content: space-between; }
  .foot { inset: auto calc(var(--u) * 6) calc(var(--u) * 2.500); }
  i { width: calc(var(--u) * 2.8); height: calc(var(--u) * 2.8); border-radius: var(--radius-round); background: #fff3cf; }
  .glow { position: absolute; inset: 0 -12%; filter: blur(calc(var(--u) * 12)) saturate(1.5); }
  .glow img { width: 100%; height: 100%; object-fit: cover; border-radius: 50%; }
</style>
