<!-- A wall of things with widths of their own. It is always flush: every line is stretched or squeezed until it
     fills the wall, so any order and any width still looks set. Two low things stack into the height of a tall one. -->
<script lang="ts" module>
  /** `w` is the width it would like, `h` how many units tall. */
  export type Item = { id: string; w: number; h: 1 | 2 };
</script>
<script lang="ts">
  import type { Snippet } from 'svelte'; import Icon from '../../../components/internal/Icon.svelte'; import { useMoves } from '../../../system/feel'; import { useSurround } from './surround';
  let { items = $bindable(), unit = 170, tile, name, editing = $bindable(false), onremove, still = false }: { items: Item[]; unit?: number; tile: Snippet<[Item]>; name: (id: string) => string; editing?: boolean; onremove?: (id: string) => void; /** Cannot be rearranged. */ still?: boolean } = $props();
  const surround = useSurround(), moves = useMoves(); let W = $state(0), root: HTMLElement;
  const gap = $derived({ filled: 8, bare: 28, sheet: 0 }[surround()]);
  type Box = { x: number; y: number; w: number; h: number }; type Block = { w: number; lines: Item[][] };
  const wide = (l: Item[]) => l.reduce((a, i) => a + i.w, 0) + (l.length - 1) * gap;
  const laid = $derived.by(() => {
    const blocks: Block[] = [], out: Record<string, Box> = {};
    for (let i = 0; i < items.length;) {
      if (items[i].h === 2) { blocks.push({ w: items[i].w, lines: [[items[i]]] }); i++; continue; }
      // Low things in a run share a block of two lines, as evenly as their widths allow.
      const run: Item[] = []; while (i < items.length && items[i].h === 1 && run.length < 4 && (run.length < 2 || W > 480 || wide([...run, items[i]]) < W * 2.1)) run.push(items[i++]);
      let cut = 1, best = Infinity; for (let c = 1; c < run.length; c++) { const d = Math.abs(wide(run.slice(0, c)) - wide(run.slice(c))); if (d < best) { best = d; cut = c; } }
      const lines = run.length === 2 && W <= 480 && wide(run) < W * 1.25 ? [run] : run.length > 1 ? [run.slice(0, cut), run.slice(cut)] : [run]; blocks.push({ w: Math.max(...lines.map(wide)), lines });
    }
    // Break into rows so that every row is as close as possible to its natural width.
    const n = blocks.length, cost = [0, ...Array(n).fill(Infinity)], from = Array(n + 1).fill(0);
    for (let b = 1; b <= n; b++) for (let a = 0; a < b; a++) { const row = blocks.slice(a, b), natural = row.reduce((s, x) => s + x.w, 0) + (row.length - 1) * gap, k = Math.log(W / natural), c = cost[a] + k * k * (k < 0 ? 1.6 : 1); if (c < cost[b]) { cost[b] = c; from[b] = a; } }
    const rows: Block[][] = []; for (let b = n; b > 0; b = from[b]) rows.unshift(blocks.slice(from[b], b));
    let y = 0; const tall = unit * 2 + gap;
    for (const row of rows) {
      const k = (W - (row.length - 1) * gap) / row.reduce((s, b) => s + b.w, 0); let x = 0;
      // A row that is one low thing does not need the height of two.
      const low = row.length === 1 && row[0].lines.length === 1 && row[0].lines[0][0].h === 1, high = low ? Math.min(tall, Math.max(unit, unit * 1.1)) : tall;
      for (const b of row) { const bw = b.w * k, h = b.lines.length > 1 ? unit : high; b.lines.forEach((l, i) => { const lk = (bw - (l.length - 1) * gap) / l.reduce((s, t) => s + t.w, 0); let lx = x; for (const t of l) { out[t.id] = { x: lx, y: y + i * (unit + gap), w: t.w * lk, h }; lx += t.w * lk + gap; } }); x += bw + gap; }
      y += high + gap;
    }
    return { out, high: Math.max(0, y - gap) };
  });
  let ready = $state(false); $effect(() => { if (W) { const t = setTimeout(() => ready = true, 80); return () => clearTimeout(t); } });
  // Hold a tile to pick it up. It trades places with whatever it is over.
  let held = $state<string | null>(null), off = $state({ x: 0, y: 0 }), start = { x: 0, y: 0 }, base = { x: 0, y: 0 }, wait: ReturnType<typeof setTimeout> | undefined, settled = 0, quiet = false;
  function down(e: PointerEvent, id: string) { if (still || e.button || (e.target as HTMLElement).closest('[data-own-drag]')) return; start = { x: e.clientX, y: e.clientY }; const box = laid.out[id]; const pick = () => { held = id; base = { x: box.x, y: box.y }; off = { x: 0, y: 0 }; quiet = true; }; clearTimeout(wait); wait = setTimeout(pick, editing ? 90 : 320); }
  function move(e: PointerEvent) {
    if (!held) { if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) clearTimeout(wait); return; }
    e.preventDefault(); off = { x: e.clientX - start.x, y: e.clientY - start.y }; if (performance.now() - settled < 260) return;
    const r = root.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, to = items.findIndex(i => { const b = laid.out[i.id]; return i.id !== held && x > b.x + b.w * .2 && x < b.x + b.w * .8 && y > b.y + b.h * .15 && y < b.y + b.h * .85; });
    if (to < 0) return; const at = items.findIndex(i => i.id === held), next = [...items], [it] = next.splice(at, 1); next.splice(to, 0, it); items = next; settled = performance.now();
  }
  function up() { clearTimeout(wait); if (held) { held = null; setTimeout(() => quiet = false, 60); } }
  let pull: { id: string; x: number; w: number } | null = null;
  const size = (id: string, w: number) => items = items.map(i => i.id === id ? { ...i, w: Math.max(130, Math.min(760, Math.round(w / 10) * 10)) } : i);
  const nudge = (id: string, d: number) => { const at = items.findIndex(i => i.id === id), to = Math.max(0, Math.min(items.length - 1, at + d)), next = [...items], [it] = next.splice(at, 1); next.splice(to, 0, it); items = next; };
</script>
<svelte:window onpointermove={move} onpointerup={up} onpointercancel={up} />
<div class="wall" class:editing class:sheet={surround() === 'sheet'} class:ready bind:clientWidth={W} bind:this={root} style:height={`${laid.high}px`} ontouchmove={e => { if (held) e.preventDefault(); }}>
  {#if W}{#each items as it, i (it.id)}{@const b = laid.out[it.id]}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="tile" class:held={held === it.id} in:moves.arrive|global={{ i: Math.min(i, 8) * .6 }} out:moves.pop style:left={`${held === it.id ? base.x + off.x : b.x}px`} style:top={`${held === it.id ? base.y + off.y : b.y}px`} style:width={`${b.w}px`} style:height={`${b.h}px`} onpointerdown={e => down(e, it.id)} onclickcapture={e => { if (quiet || editing && !(e.target as HTMLElement).closest('.edit')) { e.stopPropagation(); e.preventDefault(); } }}>
      {@render tile(it)}
      {#if editing}<div class="edit" in:moves.pop><button type="button" class="off" data-own-drag aria-label={`Remove ${name(it.id)}`} onclick={() => onremove?.(it.id)}><Icon name="close" size={14} /></button>
        <button type="button" class="pull" data-own-drag aria-label={`${name(it.id)}: arrow up and down to move, left and right to change width`} onpointerdown={e => { e.stopPropagation(); pull = { id: it.id, x: e.clientX, w: b.w }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }} onpointermove={e => { if (pull) size(pull.id, pull.w + e.clientX - pull.x); }} onpointerup={() => pull = null} onpointercancel={() => pull = null} onkeydown={e => { const d = { ArrowLeft: -40, ArrowRight: 40 }[e.key]; if (d) size(it.id, it.w + d); if (e.key === 'ArrowUp') nudge(it.id, -1); if (e.key === 'ArrowDown') nudge(it.id, 1); if (/^Arrow/.test(e.key)) e.preventDefault(); }}><i></i></button></div>{/if}
    </div>{/each}{/if}
</div>
<style>
  .wall { position: relative; min-width: 0; } .tile { position: absolute; min-width: 0; -webkit-touch-callout: none; user-select: none; -webkit-user-select: none; } .ready .tile { transition: left var(--move), top var(--move), width var(--move), height var(--move), opacity .25s, scale var(--move); }
  .ready .held { z-index: 5; scale: 1.04; transition: width var(--move), height var(--move), scale var(--move); filter: drop-shadow(0 24px 40px rgb(0 0 0 / .6)); cursor: grabbing; touch-action: none; }
  .sheet { border-radius: 24px; background: rgb(9 11 17 / .52); box-shadow: inset 0 1px 1px -.5px rgb(255 255 255 / .34), inset 0 -1px 1px -.5px rgb(255 255 255 / .18), inset 0 0 0 .5px rgb(255 255 255 / .1); overflow: clip; } .sheet .tile::before { content: ''; position: absolute; inset: 0 -.5px -.5px 0; border: solid rgb(255 255 255 / .13); border-width: 0 1px 1px 0; pointer-events: none; }
  .edit { position: absolute; inset: 0; border-radius: 24px; box-shadow: inset 0 0 0 1.5px rgb(255 255 255 / .5); pointer-events: none; z-index: 4; } .edit button { position: absolute; pointer-events: auto; border: 0; padding: 0; cursor: pointer; } .off { top: 8px; right: 8px; width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: #fff; color: #0b0d13 !important; } .off::after { content: ''; position: absolute; inset: -8px; }
  .pull { right: -4px; top: 50%; translate: 0 -50%; width: 28px; height: 64px; background: none; cursor: ew-resize !important; touch-action: none; } .pull i { position: absolute; right: 8px; top: 14px; width: 5px; height: 36px; border-radius: 9px; background: #fff; box-shadow: 0 1px 6px rgb(0 0 0 / .6); }
  .editing .tile { cursor: grab; }
</style>
