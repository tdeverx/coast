<!-- The one picture, wherever it is: small in its window, the whole screen, or on the way between the two. -->
<script lang="ts">
  import { onDestroy } from 'svelte'; import { Spring } from '../../system/spring.svelte'; import { feels } from '../../system/trail.svelte'; import { reduced } from '../../system/feel';
  import Copy from './Copy.svelte'; import Disc from './Disc.svelte'; import Listen from './Listen.svelte'; import { picture } from './picture'; import { place } from './slots'; import { pull } from './pull'; import { caption } from './library'; import { large } from '../demo/heroes'; import { usePlayer } from './player.svelte';
  const p = usePlayer(), pic = picture(large), go = new Spring(1, { response: feels.push.response, bounce: .06 });
  type Box = { x: number; y: number; w: number; h: number; r: number };
  let film = $state<HTMLElement>(), W = $state(innerWidth), H = $state(innerHeight), ok = $state(false), out = $state(0), moving = $state(false);
  let disc = $state({ x: 0, y: 0, s: 40, l: 0 }), rate = 0, was: Box | undefined, from: Box | undefined, slotName = '', on = '', drawn = 0, last = performance.now(), raf = 0;
  const tall = $derived(W / H < 1), record = $derived(p.now?.kind === 'record'), behind = $derived(p.way === 'behind');
  const whole = $derived<Box>(tall ? { x: 0, w: W, h: W * 9 / 16, y: Math.round(H * .4 - W * 9 / 32), r: 0 } : { x: 0, y: 0, w: W, h: H, r: 0 });
  const plate = $derived.by(() => { const s = tall ? Math.min(W * .8, H * .42) : Math.min(H * .64, W * .42); return tall ? { x: (W - s) / 2, y: H * .12, s } : { x: Math.max(48, W * .29 - s / 2), y: (H - s) / 2 - 24, s }; });
  const mix = (a: number, b: number, k: number) => a + (b - a) * k;
  const lerp = (a: Box, b: Box, k: number): Box => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), w: Math.max(0, mix(a.w, b.w, k)), h: Math.max(0, mix(a.h, b.h, k)), r: Math.max(0, mix(a.r, b.r, k)) });
  function home(): Box | undefined {
    const s = place(); if (!s) return was ??= { x: W / 2 - 20, y: H - 64, w: 40, h: 40, r: 20 }; const b = s.el.getBoundingClientRect(); if (!b.width) return was; const box = { x: b.x, y: b.y, w: b.width, h: b.height, r: parseFloat(getComputedStyle(s.el).borderTopLeftRadius) || 0 };
    const name = s.name + p.way + p.now?.id; if (name !== slotName) { if (was && slotName && slotName.endsWith(p.way + p.now?.id) && !reduced() && p.wide.current < .5) { from = was; go.set(0, { instant: true }); go.set(1); } else go.set(1, { instant: true }); slotName = name; }
    return go.current < .999 && from ? lerp(from, box, go.current) : box;
  }
  function frame(now: number) {
    raf = requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000); last = now; const n = p.now, o = p.wide.current; out = o;
    if (!n) { was = undefined; slotName = ''; p.flying = moving = false; on = ''; return; }
    p.run(dt); rate += ((n.playing && !p.held ? 1 : 0) - rate) * Math.min(1, dt * 4); if (record && rate > .002) p.spin = (p.spin + dt * 200 * rate) % 360000;
    const strip = p.floor.current * .8;
    let b: Box | undefined;
    if (behind) { b = { ...whole, y: mix(H - strip / 2 - whole.h / 2, whole.y, o) }; const h = record ? home() : undefined; if (h) was = h; moving = o > .001; }
    else { const h = home(); if (h) was = h; b = record ? whole : lerp(h ?? whole, whole, Math.max(0, o)); moving = o > .001 || go.current < .999; }
    p.flying = moving;
    if (record && was) disc = { x: mix(was.x, plate.x, o), y: mix(was.y, plate.y, o), s: mix(was.w, plate.s, o), l: Math.max(0, Math.min(1, o * 1.3 - .2)) };
    if (record) b = { x: 0, y: 0, w: W, h: H, r: 0 };
    if (film && b) { film.style.transform = `translate3d(${b.x}px,${b.y}px,0)`; film.style.width = `${b.w}px`; film.style.height = `${b.h}px`; film.style.borderRadius = `${b.r}px`; const m = p.way === 'bar' && !record && o < .995 ? `linear-gradient(90deg, rgb(0 0 0 / ${mix(0, 1, Math.min(1, o * 3))}), rgb(0 0 0 / ${mix(.6, 1, Math.min(1, o * 3))}) 56%, #000 90%)` : ''; if (film.style.maskImage !== m) film.style.maskImage = m; }
    const steady = on === n.id && n.playing; if (now - drawn > (steady ? 24 : 0) - 2) { drawn = now; if (pic.draw(n.id, p.t, n.length, record)) { ok = true; on = n.id; } }
  }
  raf = requestAnimationFrame(frame); onDestroy(() => cancelAnimationFrame(raf));
  const mount = (node: HTMLElement) => { node.prepend(pic.canvas); };
  const tap = (e: PointerEvent) => { if (p.tray) { p.tray = null; return; } if (e.pointerType === 'touch') { if (p.awake) { p.awake = false; } else p.wake(); } else if (!record) p.toggle(); };
  const seen = $derived(behind || moving), line = $derived(p.film && p.words !== 'Off' && p.now ? caption(p.now.at) : '');
  // The film is above the page and under the hub. Leaving the pill it has to start above both.
  const layer = $derived(behind ? 0 : p.way === 'pill' && out < .6 ? 24 : 15);
</script>
<svelte:window bind:innerWidth={W} bind:innerHeight={H} />
{#if p.now}
<div class="stage" class:seen class:fresh={p.fresh && !behind} class:record class:tall style:z-index={layer} style:--o={Math.max(0, Math.min(1, out))} style:pointer-events={out > .02 || behind ? 'auto' : 'none'} role="presentation" onpointerdown={e => pull(e, p, p.big ? tap : () => p.full_(), p.big ? 'down' : 'both')} ondblclick={() => { if (!record && !document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {}); }}>
  {#if tall || record}<div class="black" class:always={behind}></div>{#if tall && !record && (behind || out > .02)}<div class="glow" class:always={behind}><Copy /></div>{/if}{/if}
  <div class="film" class:ok bind:this={film} {@attach mount}></div>
  {#if !record || behind}<div class="feet" class:always={behind}></div>{/if}{#if behind && out < .98}<div class="brow" style:opacity={Math.max(0, 1 - out * 1.6)}></div>{/if}
  {#if record}<div class="dim"></div>{#if moving && !(behind && out < .001)}<span class="disc" class:mine={out < .98} style:transform={`translate3d(${disc.x}px,${disc.y}px,0)`}><Disc id={p.now.id} size={disc.s} label={disc.l} spin={p.spin} i={p.now.i} /></span>{/if}{#if out > .02}<Listen {plate} {tall} onspin={d => p.spin += d} />{/if}{/if}
  {#if line && out > .9}<p class="caption" class:up={p.awake} class:higher={p.looking && p.awake}><span>{line}</span></p>{/if}
</div>{/if}
<style>
  .stage { position: fixed; inset: 0; overflow: hidden; visibility: hidden; touch-action: none; user-select: none; contain: strict; } .seen { visibility: visible; } .film { position: absolute; left: 0; top: 0; overflow: hidden; will-change: transform; opacity: 0; } .film.ok { opacity: 1; } .film :global(canvas) { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .black { position: absolute; inset: 0; background: #000; opacity: var(--o); } .glow { position: absolute; inset: -10%; opacity: calc(var(--o) * .55); filter: blur(48px) saturate(1.3); } .always { opacity: 1; } .glow.always { opacity: .55; }
  /* Small, the film comes up out of the dark, so the page and the film are never seen through each other. */
  .brow { position: absolute; inset: 0; background: linear-gradient(to top, transparent calc(var(--floor) * .42), rgb(0 0 0 / .8) calc(var(--floor) * .62), #000 calc(var(--floor) * .78)); }
  .feet { position: absolute; inset: auto 0 0; height: 200px; background: linear-gradient(transparent, rgb(0 0 0 / .5)); opacity: var(--o); pointer-events: none; } .feet.always { opacity: 1; height: calc(var(--floor) + 60px); background: linear-gradient(transparent, rgb(0 0 0 / .62) 60%); } .tall .feet:not(.always) { display: none; }
  .record .film.ok { opacity: var(--o); } .record .dim { position: absolute; inset: 0; opacity: var(--o); background: rgb(4 5 10 / .5); backdrop-filter: blur(36px) saturate(1.25); } :global(.player[data-way=behind]) .record .film.ok { opacity: 1; }
  .disc { position: absolute; left: 0; top: 0; pointer-events: none; }
  /* Put on just now: the film comes up where the page's own picture was. */
  .fresh { animation: up var(--move-time) var(--move-curve) both; } @keyframes up { from { opacity: 0; } }
  .caption { position: absolute; inset: auto calc(8% + var(--hub, 0px)) calc(48px + var(--shelf, 0px)) 8%; margin: 0; text-align: center; color: #fff; font: 650 clamp(18px, 2.1vw, 30px)/1.35 var(--font-sans); text-shadow: 0 2px 10px rgb(0 0 0 / .9), 0 0 2px #000; transition: translate var(--move); pointer-events: none; text-wrap: balance; } .caption.up { translate: 0 -64px; } .caption.higher { translate: 0 -156px; } .tall .caption { inset: calc(40% + 28.125vw + 12px) 24px auto; translate: 0 0; font-size: 17px; }
  @media (prefers-reduced-motion: reduce) { .fresh { animation: none; } }
</style>
