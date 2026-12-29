<!-- 10. The count before a film starts. The hand goes round three times, and what it leaves behind is your picture. -->
<script lang="ts">
  import { chance, ease, part, type Drawn } from '../award';
  let { a, g, x, y, near, big }: Drawn = $props();
  const turns = $derived(part(g, 0.04, 0.82) * 3), left = $derived(3 - Math.min(2, Math.floor(turns))), done = $derived(g >= 0.82);
  /** Pointed at, the hand stands where the pointer is. */
  const hand = $derived(done ? (near > 0.02 ? ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360 : 360) : (turns % 1) * 360);
  const shake = $derived(done ? 0 : (chance(Math.floor(g * 70)) - 0.5) * 1.2), blink = $derived(done ? 1 : 0.86 + chance(Math.floor(g * 50)) * 0.14);
</script>

{#if big}<span class="beam" style:opacity={0.5 * ease(g, 0, 0.1)}></span>{/if}
<span class="leader" style:opacity={ease(g, 0, 0.06) * blink} style:transform="translate(calc(var(--u) * {shake}), calc(var(--u) * {-shake}))">
  <img data-cover="out" class="old" src={a.wide} alt="" />
  <img data-cover="out" src={a.wide} alt="" style:mask-image={hand < 360 ? `conic-gradient(#000 ${hand}deg, transparent ${hand + 0.6}deg)` : undefined} />
  <svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 0V100M0 50H100" class="fine" /><circle cx="50" cy="50" r="42" /><circle cx="50" cy="50" r="37" />{#if hand < 360}<path class="hand" d="M50 50L{50 + 60 * Math.sin((hand * Math.PI) / 180)} {50 - 60 * Math.cos((hand * Math.PI) / 180)}" />{/if}</svg>
  <b style:font-size="calc(var(--u) * {done && a.n > 9 ? 44 : 60})" style:transform="scale({done ? 1 + 0.25 * (1 - ease(g, 0.82, 1)) : 1})">{done ? a.n : left}</b>
</span>

<style>
  .leader { position: absolute; inset: 0; overflow: hidden; border-radius: var(--radius-round); background: #1a1916; }
  .old { filter: grayscale(1) sepia(0.35) brightness(0.42) contrast(1.1); }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  circle, path { fill: none; stroke: #f5efdf; stroke-width: 0.9; }
  .fine { stroke-width: 0.45; }
  .hand { stroke-width: 0.9; }
  b { position: absolute; inset: 0; display: grid; place-items: center; font-family: var(--font); font-weight: 800; letter-spacing: -0.07em; color: #f9f5ea; text-shadow: 0 0 calc(var(--u) * 6) rgb(0 0 0 / 0.55); padding-right: 0.06em; }
  .beam { position: absolute; left: 0; right: 0; bottom: 50%; height: 95%; background: linear-gradient(to top, rgb(255 246 220 / 0.32), transparent 92%); clip-path: polygon(46% 0, 54% 0, 100% 100%, 0 100%); filter: blur(calc(var(--u) * 2)); }
</style>
