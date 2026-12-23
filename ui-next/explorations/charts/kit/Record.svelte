<!-- An album as the record itself. Each track is a band as wide as it is long, cut deeper and brighter the more it is played.
     Put the needle down anywhere. A scratch marks a track that often gets skipped. -->
<script lang="ts" module>
  export type Track = { name: string; length: number; value: number; skips?: number };
</script>
<script lang="ts">
  import { untrack } from 'svelte'; import { Spring } from '../../../system/spring.svelte'; import { reduced, useMoves } from '../../../system/feel'; import { needle } from './needle'; import { scrubbing, type Scrub } from './scrub.svelte';
  let { tracks, art, tint = '#dfe7ff', arm: hasArm = true, look, scrub, said, label }: { tracks: Track[]; art: string; tint?: string; arm?: boolean; look?: string; scrub: Scrub; said: (i: number) => string; label: string } = $props();
  const moves = useMoves(); let size = $state(340), canvas = $state<HTMLCanvasElement>();
  const c = $derived(size / 2), outer = $derived(c * .95), inner = $derived(c * .4), gap = 4;
  const most = $derived(Math.max(1, ...tracks.map(t => t.value))), all = $derived(tracks.reduce((a, t) => a + t.length, 0) || 1);
  const bands = $derived.by(() => { let r = outer; const room = outer - inner - gap * (tracks.length - 1); return tracks.map(t => { const w = t.length / all * room, b = { out: r, in: r - w, mid: r - w / 2 }; r -= w + gap; return b; }); });
  const at = $derived(scrub.at), on = $derived(at !== null);
  $effect(() => {
    if (!canvas) return; const d = Math.min(3, devicePixelRatio || 1), g = canvas.getContext('2d')!; canvas.width = canvas.height = size * d; g.scale(d, d); g.lineWidth = .8;
    bands.forEach((b, i) => {
      const k = tracks[i].value / most, n = Math.max(2, Math.round((b.out - b.in) / 1.9));
      for (let j = 0; j <= n; j++) { const r = b.in + (b.out - b.in) * j / n; g.beginPath(); g.strokeStyle = tint; g.globalAlpha = (.1 + .8 * k ** 1.25) * (.72 + .28 * Math.sin(j * 2.3 + i)); g.lineWidth = .7 + .5 * k; g.arc(c, c, r, 0, 7); g.stroke(); } g.globalAlpha = 1;
      if ((tracks[i].skips ?? 0) > .25) { g.save(); g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 1.6; const a = 2.5 + i * .23; g.beginPath(); g.moveTo(c + Math.cos(a) * (b.in - 1), c + Math.sin(a) * (b.in - 1)); g.quadraticCurveTo(c + Math.cos(a + .05) * b.mid, c + Math.sin(a + .05) * b.mid, c + Math.cos(a + .06) * (b.out + 1), c + Math.sin(a + .06) * (b.out + 1)); g.stroke(); g.restore(); }
    });
  });
  // The arm turns on its own post, so its tip swings across the record on a real arc.
  const post = $derived({ x: size * 1.03, y: size * .06 }), D = $derived(Math.hypot(post.x - c, post.y - c)), L = $derived(size * .72), home = $derived(Math.atan2(c - post.y, c - post.x) * 180 / Math.PI);
  const swing = (r: number) => home - Math.acos(Math.min(1, Math.max(-1, (D * D + L * L - r * r) / (2 * D * L)))) * 180 / Math.PI;
  const goal = $derived(at === null ? swing(c * 1.2) : swing(bands[at].mid)); const arm = new Spring(untrack(() => swing(c * 1.2)), untrack(() => needle(moves)));
  $effect(() => { const g = goal; untrack(() => arm.set(g, { instant: reduced() })); });
  const find = (x: number, y: number) => { const r = Math.hypot(x - c, y - c); if (r > c * 1.04) return null; if (r < inner * .8) return null; let best = 0; bands.forEach((b, i) => { if (Math.abs(b.mid - r) < Math.abs(bands[best].mid - r)) best = i; }); return best; };
  const tip = $derived({ x: post.x + Math.cos(arm.current * Math.PI / 180) * L, y: post.y + Math.sin(arm.current * Math.PI / 180) * L });
</script>
<div class="deck" bind:clientWidth={size}>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="plot" role="slider" tabindex="0" aria-label={label} aria-valuemin="1" aria-valuemax={tracks.length} aria-valuenow={(at ?? 0) + 1} aria-valuetext={at === null ? 'No track' : said(at)} {@attach scrubbing({ scrub, count: () => tracks.length, find, step: (f, key) => f + (/(Right|Down)$/.test(key) ? 1 : -1) })}>
    <div class="disc" class:on><canvas bind:this={canvas}></canvas><img src={art} alt="" style:filter={look} draggable="false" /><i></i></div>
    <span class="sheen"></span>
    <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">{#if at !== null}<circle cx={c} cy={c} r={bands[at].mid} style:stroke-width={bands[at].out - bands[at].in + 3} class="band" /><circle cx={c} cy={c} r={bands[at].out + 1.5} class="edge" /><circle cx={c} cy={c} r={bands[at].in - 1.5} class="edge" />{/if}</svg>
    {#if hasArm}<svg class="arm" viewBox={`0 0 ${size} ${size}`} aria-hidden="true"><g transform={`translate(${post.x} ${post.y}) rotate(${arm.current})`}><path class="rod" d={`M-34 0H${L * .3}C${L * .52} 0 ${L * .6} 7 ${L - 22} 2`} /><rect class="weight" x="-46" y="-9" width="24" height="18" rx="5" /><rect class="head" x={L - 26} y="-6" width="28" height="13" rx="3.500" /></g><circle class="post" cx={post.x} cy={post.y} r="17" /><circle class="nub" cx={post.x} cy={post.y} r="7" /></svg>{/if}
    {#if at !== null}<span class="lens" style:left={`${tip.x}px`} style:top={`${tip.y + 30}px`}>{at + 1}</span>{/if}
  </div>
</div>
<style>
  .deck { width: 100%; min-width: 0; } .deck .plot { aspect-ratio: 1; border-radius: 50%; } .disc { position: absolute; inset: 0; border-radius: 50%; background: radial-gradient(circle, #14161c 38%, #0b0c10 41%, #0d0f14); box-shadow: 0 0 0 1px rgb(255 255 255 / .1), 0 18px 40px rgb(0 0 0 / .6); animation: spin 1.8s linear infinite paused; } .on { animation-play-state: running; } @keyframes spin { to { rotate: 360deg; } }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; } img { position: absolute; inset: 32%; width: 36%; height: 36%; border-radius: 50%; object-fit: cover; box-shadow: 0 0 0 1px rgb(0 0 0 / .6), 0 0 0 4px rgb(255 255 255 / .05); } i { position: absolute; inset: 49%; border-radius: 50%; background: #05060a; box-shadow: 0 0 0 2px rgb(255 255 255 / .5); }
  .sheen { position: absolute; inset: 2%; border-radius: 50%; background: conic-gradient(from 28deg, transparent 0 4%, rgb(255 255 255 / .13) 9%, transparent 15% 50%, transparent 54%, rgb(255 255 255 / .13) 59%, transparent 65%); mask: radial-gradient(closest-side, transparent 38%, #000 39%); pointer-events: none; }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; fill: none; pointer-events: none; } .band { stroke: rgb(255 255 255 / .1); } .edge { stroke: rgb(255 255 255 / .7); stroke-width: 1.5; }
  .arm { filter: drop-shadow(0 9px 7px rgb(0 0 0 / .55)); } .rod { stroke: #dfe3ec; stroke-width: 6; stroke-linecap: round; } .weight { fill: #6b7180; } .head { fill: #f3f5fa; } .post { fill: #2a2e39; stroke: rgb(255 255 255 / .3); } .nub { fill: #aab1c0; }
  .lens { position: absolute; z-index: 2; translate: -50% -50%; min-width: 34px; height: 28px; padding-inline: 11px; border-radius: 99px; display: grid; place-items: center; font: 750 12px/16px var(--chart-family); color: #fff; background: rgb(20 23 32 / .72); backdrop-filter: blur(6px) saturate(1.4); box-shadow: var(--chart-glass-edge), 0 4px 14px rgb(0 0 0 / .4); pointer-events: none; }
  @media (prefers-reduced-motion: reduce) { .disc { animation: none; } }
</style>
