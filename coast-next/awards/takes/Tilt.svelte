<!-- 5. A ribbed print, like the ones out of a cereal box: tilt it and one picture turns into the next, and the last one is the number. -->
<script lang="ts">
  import { ease, part, type Drawn } from '../award';
  let { a, g, x, y, near, big }: Drawn = $props();
  const ribs = $derived(big ? 26 : 11), all = $derived(a.talls.slice(0, 7)), last = $derived(all.length);
  /** Which picture is seen. At rest it stands between two, so it shows what it is. */
  const rest = $derived(big ? 0.22 : 0);
  const at = $derived(g < 1 ? last + (rest - last) * ease(g, 0.1, 1) : Math.max(0, Math.min(last, rest + (near * (x + 1) / 2 * last - rest * near))));
  const under = $derived(Math.min(last, Math.floor(at))), share = $derived(at - under);
  const slats = $derived(`repeating-linear-gradient(90deg, #000 0 ${(share * 100) / ribs}%, transparent ${(share * 100) / ribs}% ${100 / ribs}%)`);
</script>

{#snippet face(i: number)}{#if i < last}<img data-cover="out" src={all[i]} alt="" />{:else}<span class="back"><img data-cover="out" src={a.tall} alt="" /><b style:font-size="calc(var(--u) * {a.n > 9 ? 46 : 70})">{a.n}</b><em>{a.word}</em></span>{/if}{/snippet}

<span class="tilts" style:transform="perspective(calc(var(--u) * 260)) rotateY({x * 16 + (1 - ease(g, 0, 1)) * -50}deg) rotateX({-y * 9}deg)" style:opacity={part(g, 0, 0.12)}>
  <span class="print" data-corner>
    {@render face(under)}
    {#if share > 0.01 && under < last}<span class="next" style:mask-image={slats}>{@render face(under + 1)}</span>{/if}
    <span class="ribs" style:background-size="{100 / ribs}% 100%"></span>
    <span class="shine" style:background-position="{50 - x * 60}% 0"></span>
  </span>
</span>

<style>
  .tilts { position: absolute; inset: 0 16.7%; }
  .print { --corner: calc(var(--u) * 6); --side: calc(var(--u) * 66); position: absolute; inset: 0; overflow: hidden; background: var(--canvas); }
  .next, .back, .ribs, .shine { position: absolute; inset: 0; }
  .back { display: grid; place-content: center; justify-items: center; background: var(--canvas); }
  .back img { filter: blur(calc(var(--u) * 5)) saturate(1.5); transform: scale(1.2); opacity: 0.75; }
  b, em { position: relative; font-family: var(--font); font-weight: 800; font-style: normal; letter-spacing: -0.06em; line-height: 0.9; }
  em { font-size: calc(var(--u) * 9); letter-spacing: -0.03em; line-height: 1.2; }
  .ribs { background: linear-gradient(90deg, rgb(0 0 0 / 0.26), rgb(255 255 255 / 0.16) 35%, transparent 60%, rgb(0 0 0 / 0.2)); }
  .shine { background: linear-gradient(100deg, transparent 40%, rgb(255 255 255 / 0.32) 50%, transparent 60%) 50% 0 / 260% 100%; }
</style>
