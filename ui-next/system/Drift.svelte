<!-- NEW. Circles you can pick up and move about. The ones that belong together gather inside the ring; let go of
     anyone else over the ring and they are asked in. Knows nothing about who or what the circles are. -->
<script lang="ts" generics="T extends Body">
  import type { Snippet } from 'svelte';
  import { onDestroy, untrack } from 'svelte';
  import { Drift, type Body, type Ring, type Room } from './drift';
  import { reduced, useMoves } from './feel';
  let { bodies, item, label, ring = 0, gap = 10, name = 20, onpress, onask, onring }: { bodies: T[]; item: Snippet<[T]>; label: (b: T) => string; ring?: number; gap?: number; name?: number; onpress?: (b: T, e: MouseEvent) => void; onask?: (b: T) => void; onring?: (r: Ring, over: boolean) => void } = $props();
  const moves = useMoves(), els = new Map<string, HTMLElement>(); let w = $state(0), h = $state(0), box: HTMLElement, frame = 0, then = 0, world: Drift | undefined, moved = false, from = [0, 0], held = $state('');
  function paint() {
    if (!world) return;
    for (const b of world.balls) { const el = els.get(b.id); if (!el) continue; const s = b.size * 2; el.style.width = el.style.height = `${s.toFixed(1)}px`; el.style.transform = `translate3d(${(b.x - b.size).toFixed(2)}px,${(b.y - b.size).toFixed(2)}px,0)`; }
    onring?.(world.ring, world.over);
  }
  function run(t: number) { frame = 0; const more = world!.advance(Math.min(.05, (t - then) / 1000)); then = t; paint(); if (more) frame = requestAnimationFrame(run); }
  const wake = () => { if (!frame) { then = performance.now(); frame = requestAnimationFrame(run); } };
  $effect(() => {
    const list = bodies.map(b => ({ id: b.id, r: b.r, inside: b.inside, near: b.near })), room: Room = { w, h, name, gap, ring }; if (!w || !h) return;
    untrack(() => { world ??= new Drift(room); world.set(list, room); if (reduced()) { for (let i = 0; i < 200 && world.advance(.05); i++); paint(); } else { paint(); wake(); } });
  });
  onDestroy(() => cancelAnimationFrame(frame));
  const spot = (e: PointerEvent): [number, number] => { const r = box.getBoundingClientRect(), k = r.width / box.offsetWidth || 1; return [(e.clientX - r.left) / k, (e.clientY - r.top) / k]; };
  function down(e: PointerEvent, b: T) { if (e.button) return; moved = false; from = spot(e); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); held = b.id; }
  function move(e: PointerEvent, b: T) { if (held !== b.id) return; const [x, y] = spot(e); if (!moved) { if (Math.hypot(x - from[0], y - from[1]) < 5) return; moved = true; world!.hold(b.id, x, y); } world!.drag(x, y); wake(); }
  function up(b: T) { if (held !== b.id) return; held = ''; if (moved && world!.drop()) onask?.(b); wake(); }
  function keep(el: HTMLElement, id: string) { els.set(id, el); paint(); return { destroy: () => { els.delete(id); } }; }
</script>
<div class="drift" data-own-drag bind:this={box} bind:clientWidth={w} bind:clientHeight={h}>
  {#each bodies as b, i (b.id)}<button type="button" data-body={b.id} class:held={held === b.id} use:keep={b.id} aria-label={label(b)} onpointerdown={e => down(e, b)} onpointermove={e => move(e, b)} onpointerup={() => up(b)} onpointercancel={() => up(b)} onclick={e => { if (!moved) onpress?.(b, e); moved = false; }}>
    <span class="float" style:--n={i} in:moves.pop={{ from: .6 }}>{@render item(b)}</span></button>{/each}
</div>
<style>
  .drift { position: relative; width: 100%; height: 100%; min-height: 0; }
  button { position: absolute; left: 0; top: 0; border: 0; padding: 0; background: none; border-radius: 50%; cursor: grab; user-select: none; touch-action: none; will-change: transform; } .held { cursor: grabbing; z-index: 3; }
  /* Afloat: a few pixels, very slowly, and never fast enough to look like a shake. */
  .float { display: block; width: 100%; height: 100%; animation: afloat calc(9s + var(--n) * .7s) ease-in-out calc(var(--n) * -2.3s) infinite alternate; transition: scale var(--move); } .held .float { scale: 1.06; animation-play-state: paused; } @keyframes afloat { from { translate: -1.5px 2.5px; } to { translate: 1.5px -2.5px; } }
  @media (prefers-reduced-motion: reduce) { .float { animation: none; } }
</style>
