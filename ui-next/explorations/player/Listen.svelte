<!-- The whole screen for music: the record on the left, and its songs as a wheel. The song in the middle is the title. -->
<script lang="ts">
  import Wheel from '../../system/Wheel.svelte'; import Icon from '../../components/internal/Icon.svelte'; import { Spring } from '../../system/spring.svelte'; import { useMoves } from '../../system/feel'; import { untrack } from 'svelte'; import { clock } from './library'; import { usePlayer } from './player.svelte';
  let { plate, tall, onspin }: { plate: { x: number; y: number; s: number }; tall: boolean; onspin: (deg: number) => void } = $props();
  const p = usePlayer(), moves = useMoves(), n = $derived(p.now!), s = $derived(p.shelf!); let at = $state(untrack(() => n.i)), page = $state<HTMLElement>(), rest: ReturnType<typeof setTimeout>;
  $effect(() => { const i = n.i; untrack(() => at = i); });
  // Spin past the songs to look, and it comes back to the one that is on unless you press one.
  $effect(() => { const a = at, i = n.i; clearTimeout(rest); if (a !== i) rest = setTimeout(() => at = p.now?.i ?? i, 6000); return () => clearTimeout(rest); });
  const pose = (d: number) => { const a = d * .27; return `left:0;transform-origin:0 50%;transform:translate3d(${(Math.cos(a) - 1) * 70}px,calc(${Math.sin(a) * (tall ? 170 : 300)}px - 50%),0) rotate(${a * 22}deg) scale(${Math.max(.36, 1 - Math.abs(d) * .2)});opacity:${Math.max(0, 1 - Math.abs(d) * (tall ? .42 : .25))}`; };
  const R = $derived(plate.s / 2), all = $derived(s.list.reduce((a, e) => a + e.length, 0)), gone = $derived((s.list.slice(0, n.i).reduce((a, e) => a + e.length, 0) + n.at) / all);
  // The arm stands on its own post, so the needle crosses the record on a real arc.
  const post = $derived({ x: R * 2.02, y: R * .1 }), D = $derived(Math.hypot(post.x - R, post.y - R)), L = $derived(R * 1.42), home = $derived(Math.atan2(R - post.y, R - post.x) * 180 / Math.PI), swing = (r: number) => home - Math.acos(Math.min(1, Math.max(-1, (D * D + L * L - r * r) / (2 * D * L)))) * 180 / Math.PI;
  const arm = new Spring(untrack(() => swing(R * 1.24)), { response: .9, bounce: .05 }); $effect(() => { const to = n.playing || p.held ? swing(R * (.94 - gone * .53)) : swing(R * 1.08); untrack(() => arm.set(to)); });
  function turn(e: PointerEvent) {
    if (e.button) return; e.stopPropagation(); const b = (e.currentTarget as HTMLElement).getBoundingClientRect(), cx = b.x + b.width / 2, cy = b.y + b.height / 2, a = (m: PointerEvent) => Math.atan2(m.clientY - cy, m.clientX - cx) * 180 / Math.PI; let last = a(e), moved = 0; p.held = true;
    const move = (m: PointerEvent) => { let d = a(m) - last; if (d > 180) d -= 360; if (d < -180) d += 360; last = a(m); moved += Math.abs(d); onspin(d); p.t = Math.max(0, Math.min(n.length - 1, p.t + d / 360 * 24)); n.at = p.t; };
    const up = () => { p.held = false; removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (moved < 3) p.toggle(); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  const key = (e: KeyboardEvent) => { const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 10 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -10 : 0; if (d) { e.preventDefault(); e.stopPropagation(); p.seek(p.t + d); onspin(d * 15); } };
</script>
<div class="listen" class:tall bind:this={page}>
  <div class="hand" role="slider" tabindex="0" aria-label={`Turn the record, ${n.track}`} aria-valuemin="0" aria-valuemax={Math.floor(n.length)} aria-valuenow={Math.floor(n.at)} aria-valuetext={clock(n.at)} style:left={`${plate.x}px`} style:top={`${plate.y}px`} style:width={`${plate.s}px`} style:height={`${plate.s}px`} onpointerdown={turn} onkeydown={key}></div>
  <svg class="arm" style:left={`${plate.x}px`} style:top={`${plate.y}px`} width={plate.s} height={plate.s} aria-hidden="true"><g transform={`translate(${post.x} ${post.y}) rotate(${arm.current})`}><path class="rod" d={`M-34 0H${L * .3}C${L * .52} 0 ${L * .6} 7 ${L - 22} 2`} /><rect class="weight" x="-46" y="-9" width="24" height="18" rx="5" /><rect class="head" x={L - 26} y="-6" width="28" height="13" rx="3.500" /></g><circle class="post" cx={post.x} cy={post.y} r="17" /><circle class="nub" cx={post.x} cy={post.y} r="7" /></svg>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="songs" style:--x={`${plate.x + plate.s + 88}px`} style:--y={`${plate.y + plate.s + 20}px`} onpointerdown={e => e.stopPropagation()}><Wheel eager items={s.list} bind:at label={`Songs on ${s.name}`} gap={tall ? 52 : 72} area={page} {pose} name={e => e.name} onpress={k => p.pick(k)}>
    {#snippet item(e, k, near)}<b class="name" class:near class:on={k === n.i}><span>{e.name}</span>{#if near}<i in:moves.pop>{#if k === n.i}<small>{s.of}</small>{:else}<Icon name="play" />{/if}</i>{/if}</b>{/snippet}</Wheel></div>
</div>
<style>
  .listen { position: absolute; inset: 0; opacity: clamp(0, calc(var(--o) * 3 - 2), 1); } .hand { position: absolute; z-index: 2; border-radius: 50%; cursor: grab; touch-action: none; } .hand:active { cursor: grabbing; }
  .songs { position: absolute; left: var(--x); right: calc(var(--page) + var(--right, 0px)); top: 96px; bottom: 120px; } .tall .songs { left: 24px; right: 24px; top: var(--y); bottom: calc(var(--strip) + var(--deck, 56px) + 24px); }
  .name { display: flex; align-items: baseline; gap: 16px; font: 850 46px/1.1 var(--font-sans); letter-spacing: -.045em; white-space: nowrap; text-shadow: 0 2px 16px rgb(0 0 0 / .5); } .name i { font-style: normal; align-self: center; display: grid; } .name :global(svg) { width: 24px; height: 24px; } small { font: 650 15px/20px var(--font-sans); letter-spacing: 0; color: var(--soft-ink); translate: 0 6px; } .tall .name { font-size: 32px; } .tall small { translate: 0 3px; }
  .arm { position: absolute; z-index: 1; overflow: visible; fill: none; pointer-events: none; filter: drop-shadow(0 9px 7px rgb(0 0 0 / .55)); } .rod { stroke: #dfe3ec; stroke-width: 6; stroke-linecap: round; } .weight { fill: #6b7180; } .head { fill: #f3f5fa; } .post { fill: #2a2e39; stroke: rgb(255 255 255 / .3); } .nub { fill: #aab1c0; }
  @media (max-width: 1100px) and (min-aspect-ratio: 1) { .name { font-size: 34px; } }
</style>
