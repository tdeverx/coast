<!-- Finished things as spines on a shelf, as thick as they were long. Touch one and it slides out and turns to face you. -->
<script lang="ts" module>
  export type Spine = { id: string; name: string; size: number; art: string; look?: string };
</script>
<script lang="ts">
  import { scrubbing, type Scrub } from './scrub.svelte'; import { clamp } from './scale';
  let { items, scrub, said, label, unit = .062, tall = 164, square = .68, most = 3 }: { items: Spine[]; scrub: Scrub; said: (i: number) => string; label: string; unit?: number; tall?: number; square?: number; most?: number } = $props();
  let width = $state(700); const face = $derived(tall * square), at = $derived(scrub.at), gap = 2, line = $derived(tall + 34);
  // Thickness is to scale. When there are too many for the shelves, the whole scale shrinks together.
  const placed = $derived.by(() => { const room = Math.max(120, width - face * .97 - 6); let k = unit, out: { row: number; x: number; w: number; h: number }[] = []; for (let tries = 0; tries < 30; tries++) { let row = 0, x = 0; out = items.map((s, i) => { const w = clamp(s.size * k, 5, 58); if (x + w > room && x) { row++; x = 0; } const p = { row, x, w, h: tall * (.84 + ((i * 37 + s.name.length * 13) % 17) / 100) }; x += w + gap; return p; }); if (row < most) break; k *= .86; } return out; });
  const rows = $derived((placed.at(-1)?.row ?? 0) + 1), grow = $derived(face * .8);
  const find = (x: number, y: number) => { const r = clamp(Math.floor(y / line), 0, rows - 1), here = placed.map((p, i) => ({ ...p, i })).filter(p => p.row === r); const out = at !== null && placed[at].row === r ? at : null; let best: number | null = null; for (const p of here) { const push = out !== null && p.i > out ? grow : 0, a = p.x + push, b = a + p.w + gap + (p.i === out ? grow : 0); if (x >= a && x < b) best = p.i; } return best ?? (here.length && x > here.at(-1)!.x + here.at(-1)!.w ? here.at(-1)!.i : null); };
  const down = (from: number, key: string) => { if (key === 'ArrowLeft') return from - 1; if (key === 'ArrowRight') return from + 1; const p = placed[from], to = p.row + (key === 'ArrowDown' ? 1 : -1); let best = from, d = 1e9; placed.forEach((q, i) => { if (q.row === to && Math.abs(q.x - p.x) < d) { d = Math.abs(q.x - p.x); best = i; } }); return best; };
</script>
<div class="plot" bind:clientWidth={width} style:height={`${rows * line}px`} style={`--tall:${tall}px;--face:${face}px;--line:${line}px`} role="slider" tabindex="0" aria-label={label} aria-valuemin="1" aria-valuemax={Math.max(1, items.length)} aria-valuenow={(at ?? 0) + 1} aria-valuetext={items.length ? said(at ?? 0) : 'Empty'} {@attach scrubbing({ scrub, count: () => items.length, find, step: down })}>
  {#each Array(rows) as _, r}<i class="board" style:top={`${(r + 1) * line - 20}px`}></i>{/each}
  {#each items as s, i (s.id)}{@const p = placed[i]}{@const out = at === i}{@const push = at !== null && placed[at].row === p.row && i > at ? grow : 0}{@const last = placed[i + 1]?.row !== p.row && p.x > 60}
    <span class="book" class:out class:back={at !== null && !out} class:lean={last && !out && at === null} style:width={`${p.w}px`} style:height={`${p.h}px`} style:transform={`translate(${p.x + push + (last && at === null ? 15 : 0)}px, ${(p.row + 1) * line - 20 - p.h}px)`} style:--i={i % 40}><span class="drop"><span class="box">
      <span class="spine"><img src={s.art} alt="" draggable="false" style:filter={s.look} style:object-position={`${(i * 29) % 100}% 50%`} />{#if p.w > 17}<b style:max-width={`${p.h - 26}px`}>{s.name}</b>{/if}</span>
      {#if out}<span class="cover"><img src={s.art} alt="" draggable="false" style:filter={s.look} /></span>{/if}
    </span></span></span>{/each}
</div>
<style>
  .board { position: absolute; inset-inline: 0; height: 7px; border-radius: 3px; background: linear-gradient(rgb(255 255 255 / .34), rgb(255 255 255 / .1)); box-shadow: 0 12px 18px rgb(0 0 0 / .5); }
  .book { position: absolute; left: 0; top: 0; perspective: 900px; perspective-origin: 50% 40%; transition: transform var(--move), opacity .16s; pointer-events: none; } .drop, .box, .spine { display: block; position: absolute; inset: 0; } .drop { transform-style: preserve-3d; animation: land var(--move) both; animation-delay: calc(var(--i) * var(--step)); } @keyframes land { from { transform: translateY(-46px); opacity: 0; } }
  .box { transform-style: preserve-3d; transform-origin: 0 100%; transition: transform var(--move); } .out { z-index: 3; } .out .box { transform: translateY(-10px) rotateY(-52deg) translateZ(14px) scale(1.04); } .lean .box { transform: rotate(-5deg); } .back { opacity: .5; }
  .spine { border-radius: 3px; overflow: hidden; box-shadow: inset 0 0 0 .5px rgb(255 255 255 / .22); } img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; } .spine::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, rgb(0 0 0 / .5), rgb(255 255 255 / .22) 26%, transparent 55%, rgb(0 0 0 / .45)); }
  b { position: absolute; z-index: 1; left: 50%; top: 50%; translate: -50% -50%; writing-mode: vertical-rl; font: 750 12px/1.1 var(--chart-family); color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 0 4px #000, 0 1px 2px #000; }
  .cover { position: absolute; left: 100%; top: 0; height: 100%; width: var(--face); transform-origin: 0 50%; transform: rotateY(90deg); border-radius: 0 4px 4px 0; overflow: hidden; box-shadow: var(--chart-art-edge); }
  @media (prefers-reduced-motion: reduce) { .drop { animation: none; } .book, .box { transition: none; } }
</style>
