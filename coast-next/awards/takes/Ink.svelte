<!-- 6. A screen print in two inks on paper. Earning it prints it: a dotted ink, then a flat one, then they slide into place. -->
<script lang="ts">
  import { ease, part, type Drawn } from '../award';
  let { a, g, x, y, near, big }: Drawn = $props();
  const inks = { whole: ['#0d5c4a', '#ff8a1f'], nights: ['#3a2f9c', '#ff5d8f'], party: ['#c2331f', '#2fb5d6'], countries: ['#14508f', '#ffb000'], year: ['#6b2a8c', '#22b8a0'], own: ['#23202b', '#ff5a1f'] } as const;
  const pair = $derived(inks[a.id]);
  /** How far the second one lies beside the first. */
  const off = $derived(1.4 + (1 - ease(g, 0.72, 1)) * 5), dx = $derived(off * 0.7 + x * near * 4), dy = $derived(-off * 0.4 + y * near * 4);
  const first = $derived(part(g, 0.08, 0.36)), second = $derived(part(g, 0.4, 0.7));
</script>

{#snippet dotted(turn: number, strong: number)}<span class="dots" style:--turn="{turn}deg" style:--strong={strong}><img data-cover="out" src={a.tall} alt="" /><i></i></span>{/snippet}

<span class="sheet" data-corner class:big style:opacity={ease(g, 0, 0.08)}>
  <span class="layer" style:clip-path="inset(0 0 {(1 - second) * 100}% 0)" style:transform="translate(calc(var(--u) * {dx}), calc(var(--u) * {dy}))"><img data-cover="out" class="flat" src={a.tall} alt="" /><span class="ink" style:background={pair[1]}></span></span>
  <span class="layer" style:clip-path="inset(0 0 {(1 - first) * 100}% 0)">{@render dotted(35, 1.3)}<span class="ink" style:background={pair[0]}></span></span>
  <b class="n" style:font-size="calc(var(--u) * {a.n > 9 ? 40 : 54})" style:color={pair[1]} style:opacity={second} style:transform="translate(calc(var(--u) * {dx}), calc(var(--u) * {dy}))">{a.n}</b>
  <b class="n" style:font-size="calc(var(--u) * {a.n > 9 ? 40 : 54})" style:opacity={first}>{a.n}</b>
  {#if first > 0 && first < 1}<span class="bar" style:top="{first * 100}%"></span>{/if}{#if second > 0 && second < 1}<span class="bar" style:top="{second * 100}%"></span>{/if}
</span>

<style>
  .sheet { --corner: calc(var(--u) * 3); --side: calc(var(--u) * 66); --dot: calc(var(--u) * 2.2); position: absolute; inset: 0 16.7%; overflow: hidden; background: #f3eee3; isolation: isolate; }
  .big { --dot: calc(var(--u) * 1.15); }
  .layer { position: absolute; inset: calc(var(--u) * 4); overflow: hidden; mix-blend-mode: multiply; isolation: isolate; background: white; }
  .dots { position: absolute; inset: 0; background: white; filter: contrast(14); overflow: hidden; }
  .dots img { filter: grayscale(1) contrast(1.15) brightness(var(--strong)) blur(calc(var(--u) * 0.4)); }
  .dots i { position: absolute; inset: -60%; rotate: var(--turn); background: radial-gradient(closest-side, #000, #fff) 0 0 / var(--dot) var(--dot); opacity: 0.5; }
  .flat { filter: grayscale(1) contrast(1.35) brightness(1.1); }
  .ink { position: absolute; inset: 0; mix-blend-mode: lighten; }
  .n { position: absolute; left: calc(var(--u) * 7); bottom: calc(var(--u) * 8); color: #f3eee3; font-family: var(--font); font-weight: 900; letter-spacing: -0.07em; line-height: 0.74; }
  .bar { position: absolute; inset-inline: 0; height: calc(var(--u) * 5); translate: 0 -50%; background: #10131c; }
</style>
