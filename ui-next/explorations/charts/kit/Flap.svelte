<!-- One letter of a split-flap board. It never jumps to a letter, it clatters through a few on the way. -->
<script lang="ts">
  import { untrack } from 'svelte'; import { reduced } from '../../../system/feel';
  let { char, delay = 0, seed = 0 }: { char: string; delay?: number; seed?: number } = $props();
  const wheel = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'; let was = $state(' '), now = $state(' '), n = $state(0);
  $effect(() => {
    const to = char, from = untrack(() => now); if (to === from) return;
    if (reduced()) { was = now = to; return; }
    let stop = false, left = to === ' ' ? 1 : 2 + seed % 4; const each = 74;
    const go = () => { if (stop) return; left--; was = now; now = left <= 0 ? to : wheel[(wheel.indexOf(to) + 37 * 9 - left * 3 + seed) % 37]; n++; if (left > 0) t = setTimeout(go, each); };
    let t = setTimeout(go, delay); return () => { stop = true; clearTimeout(t); };
  });
</script>
<span class="flap"><b class="top">{now}</b><b class="low">{was}</b>{#key n}{#if n}<b class="top fall">{was}</b><b class="low land">{now}</b>{/if}{/key}</span>
<style>
  .flap { position: relative; display: block; width: var(--cw); height: var(--ch); perspective: 160px; } b { position: absolute; inset: 0; border-radius: 3.5px; display: grid; place-items: center; font: 750 var(--cf)/1 var(--chart-family); color: #fff; background: linear-gradient(#2b303c, #1d212b 49.5%, #000 49.5% 51.5%, #252a35 51.5%, #1a1d26); backface-visibility: hidden; } .top { clip-path: inset(0 0 50% 0); } .low { clip-path: inset(50% 0 0 0); }
  .fall { animation: fall calc(var(--move-time) * .06) ease-in both; } .land { animation: land calc(var(--move-time) * .06) calc(var(--move-time) * .06) ease-out both; } @keyframes fall { to { transform: rotateX(-90deg); filter: brightness(.5); visibility: hidden; } } @keyframes land { from { transform: rotateX(90deg); filter: brightness(1.7); } }
</style>
