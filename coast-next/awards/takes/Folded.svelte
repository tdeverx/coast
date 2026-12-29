<!-- 9. A strip folded like a map, with a panel for each night, stop or episode. It opens when you earn it, and again when you point at it. -->
<script lang="ts">
  import { ease, smooth, type Drawn } from '../award';
  let { a, g, x, y, near, big }: Drawn = $props();
  const all = $derived(a.talls.slice(0, 6)), many = $derived(all.length + 1), flat = 0.84;
  const wide = $derived(100 / (many * flat)), open = $derived(smooth(g, 0.12, 0.62) * 1.42 - smooth(g, 0.66, 1) * 0.42);
  /** How far each panel is turned away, in degrees. */
  const turn = $derived(87 - 54 * open - near * 12), lean = $derived((turn * Math.PI) / 180);
  const panels = $derived(Array.from({ length: many }, (_, i) => ({ x: i * wide * Math.cos(lean), z: i % 2 ? -wide * Math.sin(lean) : 0, by: i % 2 ? -turn : turn })));
  const whole = $derived(many * wide * Math.cos(lean));
</script>

<span class="strip" style:opacity={ease(g, 0, 0.1)} style:transform="rotateX({-8 - y * 10}deg) rotateY({x * 14 - 6}deg) translateX(calc(var(--u) * {(100 - whole) / 2}))">
  {#each panels as { x: px, z, by }, i (i)}
    <span class="panel" style:width="calc(var(--u) * {wide + 0.1})" style:transform="translate3d(calc(var(--u) * {px}), 0, calc(var(--u) * {z})) rotateY({by}deg)">
      {#if i}<img data-cover="out" src={all[i - 1]} alt="" />{:else}<img data-cover="out" class="cover" src={a.tall} alt="" /><b>{a.n}</b>{/if}
      <i style:opacity={(i % 2 ? 0.62 : 0.06) * Math.sin(lean) + 0.02}></i>
    </span>
  {/each}
</span>

<style>
  :global(.one):has(> .strip) { perspective: calc(var(--u) * 240); }
  .strip { position: absolute; inset: 19% 0; transform-style: preserve-3d; }
  .panel { position: absolute; top: 0; left: 0; height: 100%; overflow: hidden; transform-origin: 0 50%; backface-visibility: visible; background: var(--canvas); }
  .panel:first-child { border-radius: calc(var(--u) * 3) 0 0 calc(var(--u) * 3); }
  .panel:last-child { border-radius: 0 calc(var(--u) * 3) calc(var(--u) * 3) 0; }
  .cover { filter: blur(calc(var(--u) * 2)) brightness(0.62) saturate(1.4); transform: scale(1.3); }
  b { position: absolute; inset: 0; display: grid; place-items: center; font-family: var(--font); font-weight: 800; font-size: calc(var(--u) * 13); letter-spacing: -0.06em; }
  i { position: absolute; inset: 0; background: #000; }
</style>
