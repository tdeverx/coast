<!-- NEW. A field of widgets that fills whatever space it is given. It packs them, lets you
     hold, drag, resize, turn over and remove them, and knows nothing about what is on them. -->
<script module lang="ts">
  export type Tile = { id: string; w: 1 | 2; h: 1 | 2; off?: boolean };
  export type Placed = Tile & { x: number; y: number };
  /** First free place in reading order. What does not fit waits in the tray. */
  export function pack(items: Tile[], cols: number, rows: number, sizes: (id: string) => string[] = () => []) {
    const grid: boolean[][] = [], placed: Placed[] = [], waiting: Tile[] = [];
    const free = (x: number, y: number, w: number, h: number) => { if (x + w > cols || y + h > rows) return false; for (let r = y; r < y + h; r++) for (let c = x; c < x + w; c++) if (grid[r]?.[c]) return false; return true; };
    for (const item of items) {
      if (item.off) { waiting.push(item); continue; }
      const w = Math.min(item.w, cols) as 1 | 2; let done = false;
      for (let y = 0; y < Math.min(rows, 60) && !done; y++) for (let x = 0; x < cols && !done; x++) if (free(x, y, w, item.h)) { for (let r = y; r < y + item.h; r++) for (let c = x; c < x + w; c++) (grid[r] ??= [])[c] = true; placed.push({ ...item, w, x, y }); done = true; }
      if (!done) waiting.push(item);
    }
    // Gaps left at the end are taken by a neighbour that has a size to fit.
    const deep = placed.reduce((a, p) => Math.max(a, p.y + p.h), 0);
    for (let y = 0; y < deep; y++) for (let x = 0; x < cols; x++) { if (grid[y]?.[x]) continue;
      const left = placed.find(p => p.w === 1 && p.x + 1 === x && p.y === y && p.h === 1 && sizes(p.id).includes('2x1')); if (left) { left.w = 2; grid[y][x] = true; continue; }
      const up = placed.find(p => p.h === 1 && p.y + 1 === y && p.x === x && sizes(p.id).includes(`${p.w}x2`) && (p.w === 1 || x + 1 < cols && !grid[y]?.[x + 1])); if (up) { up.h = 2; for (let c = x; c < x + up.w; c++) (grid[y] ??= [])[c] = true; } }
    return { placed, waiting, deep };
  }
</script>
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Spring } from './spring.svelte';
  import Icon from '../components/internal/Icon.svelte';
  import { reduced, useMoves } from './feel';
  let { items = $bindable(), waiting = $bindable([]), front, back, name, sizes, cell = 152, gap = 12, from = 'right', edit = false, still = false }: {
    items: Tile[]; waiting?: Tile[]; front: Snippet<[Placed]>; back?: Snippet<[Placed, () => void]>; name: (id: string) => string; sizes?: (id: string) => string[];
    cell?: number; gap?: number; from?: 'left' | 'right' | 'centre'; edit?: boolean; still?: boolean;
  } = $props();
  const moves = useMoves();
  let width = $state(0), height = $state(0), turned = $state<string | null>(null), held = $state<string | null>(null), field: HTMLElement;
  const phone = $derived(width < 560);
  const cols = $derived(Math.max(2, Math.round((width + gap) / (cell + gap)))), rows = $derived(phone ? 99 : Math.max(2, Math.round((height + gap) / (cell + gap))));
  const cw = $derived((width - gap * (cols - 1)) / cols), ch = $derived(phone ? cw : (height - gap * (Math.max(rows - 1, Math.min(rows, packed.deep)) - 1)) / Math.max(rows - 1, Math.min(rows, packed.deep)));
  const packed = $derived(width ? pack(items, cols, rows, sizes) : { placed: [], waiting: [], deep: 0 });
  $effect(() => { waiting = packed.waiting; });
  const span = (n: number, c: number) => n * c + (n - 1) * gap;
  const deep = $derived(packed.deep);
  // Whatever lands pushes a ring through its neighbours, like a drop on water.
  export function ripple(id: string, power = 1) {
    if (reduced()) return; const at = packed.placed.find(p => p.id === id); if (!at) return;
    const cx = (at.x + at.w / 2) * cw, cy = (at.y + at.h / 2) * ch;
    for (const p of packed.placed) { if (p.id === id) continue;
      const dx = (p.x + p.w / 2) * cw - cx, dy = (p.y + p.h / 2) * ch - cy, d = Math.hypot(dx, dy) || 1, push = 16 * power * Math.exp(-d / 420);
      field.querySelector(`[data-tile="${p.id}"] .lift`)?.animate([{ transform: 'none', easing: 'cubic-bezier(.2,.7,.4,1)' }, { transform: `translate(${dx / d * push}px,${dy / d * push}px)`, offset: .22, easing: moves.curve }, { transform: 'none' }], { duration: moves.duration * 1.25, delay: d * .42 });
    }
  }
  function land(_n: Element, p: Placed) {
    if (reduced()) return { duration: 0 };
    const cx = p.x + p.w / 2 - cols / 2, cy = p.y + p.h / 2 - Math.min(rows, deep) / 2, away = from === 'right' ? cols - p.x - p.w : from === 'left' ? p.x : Math.abs(cx);
    return { duration: moves.duration, delay: (away + p.y * .6) * moves.feel.step, css: (t: number) => { const k = 1 - moves.ease(t); return `opacity:${Math.min(1, t * 3)};transform:translate3d(${cx * 34 * k}px,${cy * 34 * k}px,0) scale(${1 + .42 * k})`; } };
  }
  const dx = new Spring(0, moves.spring), dy = new Spring(0, moves.spring); let grab = { x: 0, y: 0 }, timer: ReturnType<typeof setTimeout>, settling = false, start = { x: 0, y: 0 }, swallow = false;
  function down(e: PointerEvent, id: string) {
    if (e.button || turned === id || (e.target as HTMLElement).closest('[data-own-drag], input, [role=slider]')) return;
    const el = e.currentTarget as HTMLElement; start = { x: e.clientX, y: e.clientY };
    timer = setTimeout(() => { held = id; grab = { ...start }; dx.set(0, { instant: true }); dy.set(0, { instant: true }); try { el.setPointerCapture(e.pointerId); } catch {} }, edit ? 0 : 280);
  }
  function move(e: PointerEvent) {
    if (!held) { if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 9) clearTimeout(timer); return; }
    dx.set(e.clientX - grab.x, { instant: true }); dy.set(e.clientY - grab.y, { instant: true });
    if (settling) return;
    const b = field.getBoundingClientRect(), x = (e.clientX - b.left) / (cw + gap), y = (e.clientY - b.top) / (ch + gap), me = packed.placed.find(p => p.id === held)!;
    const over = packed.placed.find(p => p.id !== held && x > p.x + .15 && x < p.x + p.w - .15 && y > p.y + .15 && y < p.y + p.h - .15);
    if (!over || !me) return;
    const next = [...items], a = next.findIndex(t => t.id === held), c = next.findIndex(t => t.id === over.id); const [t] = next.splice(a, 1); next.splice(c, 0, t); items = next; settling = true;
    requestAnimationFrame(() => { const now = packed.placed.find(p => p.id === held); if (now) { grab.x += (now.x - me.x) * (cw + gap); grab.y += (now.y - me.y) * (ch + gap); dx.set(e.clientX - grab.x, { instant: true }); dy.set(e.clientY - grab.y, { instant: true }); } setTimeout(() => settling = false, 180); });
  }
  function up() { clearTimeout(timer); if (!held) return; swallow = true; setTimeout(() => swallow = false, 30); dx.target = 0; dy.target = 0; const was = held; ripple(was, .8); setTimeout(() => { if (held === was) held = null; }, moves.duration * .6); }
  let half = $state<string | null>(null);
  function turn(id: string | null) {
    const el = id ?? turned; if (!el) return; const node = field.querySelector<HTMLElement>(`[data-tile="${el}"] .lift`)!;
    if (reduced()) { turned = id; return; }
    half = el; node.animate([{ transform: 'perspective(900px) rotateY(0) scale(1)' }, { transform: `perspective(900px) rotateY(${id ? 90 : -90}deg) scale(1.04)` }], { duration: moves.duration * .26, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' }).finished.then(run => { turned = id; run.cancel(); node.animate([{ transform: `perspective(900px) rotateY(${id ? -90 : 90}deg) scale(1.04)` }, { transform: 'perspective(900px) rotateY(0) scale(1)' }], { duration: moves.duration, easing: moves.curve }); half = null; });
  }
</script>
<div class="field" class:phone class:busy={!!held} bind:clientWidth={width} bind:clientHeight={height} bind:this={field} style:--cell={`${Math.min(cw, ch)}px`}>
  {#if width}<div class="room" style:height={phone ? `${span(deep, ch)}px` : '100%'}>
    {#each packed.placed as p (p.id)}
      <div class="tile" class:held={held === p.id} class:turned={turned === p.id} data-tile={p.id} role="group" aria-label={name(p.id)} style:width={`${span(p.w, cw)}px`} style:height={`${span(p.h, ch)}px`} style:translate={`${p.x * (cw + gap)}px ${p.y * (ch + gap)}px`}
        onpointerdown={e => down(e, p.id)} onpointermove={move} onpointerup={up} onpointercancel={up} onclickcapture={e => { if (swallow || edit && !(e.target as HTMLElement).closest('.info')) { e.stopPropagation(); e.preventDefault(); } }}>
        <div class="land" in:land|global={p} out:moves.pop|global={{ from: 1.12 }}><div class="lift" style:translate={held === p.id ? `${dx.current}px ${dy.current}px` : undefined}>
          {#if turned === p.id && back}{@render back(p, () => turn(null))}{:else}{@render front(p)}{#if back && !still}<button class="info" type="button" aria-label={`Change ${name(p.id)}`} onpointerdown={e => e.stopPropagation()} onclick={() => turn(p.id)}><Icon name="info" /></button>{/if}{/if}
        </div></div>
      </div>
    {/each}
  </div>{/if}
</div>
<style>
  .field { position: relative; height: 100%; min-width: 0; } .room { position: relative; } .phone { height: auto; }
  .tile { position: absolute; top: 0; left: 0; transition: translate var(--move), width var(--move), height var(--move); user-select: none; -webkit-user-select: none; } .land, .lift { height: 100%; } .lift { position: relative; transition: scale var(--move), filter var(--move); }
  .held { z-index: 5; cursor: grabbing; } .held .lift { scale: 1.06; filter: drop-shadow(0 24px 30px rgb(0 0 0 / .5)); }
  .info { position: absolute; right: 8px; bottom: 8px; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 50%; display: grid; place-items: center; background: rgb(10 12 18 / .55); color: #fff; box-shadow: inset 0 .5px 0 rgb(255 255 255 / .4); cursor: pointer; opacity: 0; scale: .6; transition: opacity var(--action-feedback), scale var(--move); } .info :global(svg) { width: 14px; height: 14px; } .info::after { content: ''; position: absolute; inset: -10px; }
  @media (hover: hover) { .tile:hover .info { opacity: 1; scale: 1; } } .info:focus-visible { opacity: 1; scale: 1; } @media (hover: none) { .info { opacity: .0; } .tile:focus-within .info { opacity: 1; scale: 1; } }
</style>
